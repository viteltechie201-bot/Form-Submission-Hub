import { and, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { db, submissionsTable } from "@workspace/db";
import { logger } from "./logger";
import { adminChatId, answerCallbackQuery, reflectDecisionOnMessage, registerWebhook } from "./telegram";

export type CallbackQuery = {
  id: string;
  data?: string;
  message?: { chat?: { id?: number | string }; message_id?: number };
};

// Secret shared between our own setWebhook call and the webhook route, so we
// can reject requests that don't carry Telegram's `X-Telegram-Bot-Api-Secret-Token`
// header. Derived deterministically from the bot token (never logged or
// transmitted anywhere but the setWebhook call itself) so it stays stable
// across restarts — a fresh random secret each boot would lock out
// legitimate callbacks whenever `setWebhook` re-registration failed or
// raced with an in-flight Telegram delivery using the previous value.
export const webhookSecret = process.env.TELEGRAM_BOT_TOKEN
  ? crypto.createHash("sha256").update(process.env.TELEGRAM_BOT_TOKEN).digest("hex")
  : crypto.randomBytes(24).toString("hex");

function parseCallbackData(data: string): { action: "approved" | "rejected"; id: number } | null {
  const match = /^(approve|reject):(\d+)$/.exec(data);
  if (!match) return null;

  return {
    action: match[1] === "approve" ? "approved" : "rejected",
    id: Number(match[2]),
  };
}

export async function handleCallbackQuery(callbackQuery: CallbackQuery): Promise<void> {
  const expectedChatId = adminChatId();
  const senderChatId = callbackQuery.message?.chat?.id;

  // Security: only process button taps coming from the configured admin
  // chat. Telegram delivers callback_query updates for the exact chat the
  // message was sent to, so this rejects any other chat/bot interaction.
  if (!expectedChatId || senderChatId == null || String(senderChatId) !== expectedChatId) {
    logger.warn(
      { senderChatId },
      "Ignoring Telegram callback query from an unrecognized chat",
    );
    await answerCallbackQuery(callbackQuery.id, "Not authorized.");
    return;
  }

  const parsed = callbackQuery.data ? parseCallbackData(callbackQuery.data) : null;
  if (!parsed) {
    await answerCallbackQuery(callbackQuery.id, "Unrecognized action.");
    return;
  }

  // Atomic, idempotent transition: only succeeds if the submission is still
  // "pending", so double-taps or duplicate updates can't flip an already
  // decided application.
  const [submission] = await db
    .update(submissionsTable)
    .set({ status: parsed.action })
    .where(
      and(
        eq(submissionsTable.id, parsed.id),
        eq(submissionsTable.status, "pending"),
      ),
    )
    .returning();

  if (!submission) {
    await answerCallbackQuery(callbackQuery.id, "Already reviewed.");
    return;
  }

  await answerCallbackQuery(
    callbackQuery.id,
    parsed.action === "approved" ? "Marked as approved." : "Marked as rejected.",
  );

  if (submission.telegramChatId && submission.telegramMessageId != null) {
    await reflectDecisionOnMessage(
      { chatId: submission.telegramChatId, messageId: submission.telegramMessageId },
      submission,
      parsed.action,
    );
  }

  logger.info(
    { submissionId: submission.id, status: submission.status },
    "Application status updated from Telegram admin action",
  );
}

/**
 * Registers our webhook URL with Telegram so admin button taps are pushed to
 * `POST /api/telegram/callback` instead of requiring a polling loop. Safe to
 * call on every startup — Telegram treats repeated identical registrations
 * as a no-op.
 */
export async function setupTelegramWebhook(): Promise<void> {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    logger.warn(
      "Telegram credentials are not configured; admin approval webhook is disabled",
    );
    return;
  }

  const domain = process.env.REPLIT_DEV_DOMAIN ?? process.env.REPLIT_DOMAINS?.split(",")[0];
  if (!domain) {
    logger.warn(
      "No public domain available; skipping Telegram webhook registration",
    );
    return;
  }

  const url = `https://${domain}/api/telegram/callback`;
  const ok = await registerWebhook(url, webhookSecret);
  if (ok) {
    logger.info({ url }, "Registered Telegram webhook for admin approvals");
  }
}
