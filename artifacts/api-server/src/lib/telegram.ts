import { logger } from "./logger";

type PendingSubmission = {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
};

type SentMessage = {
  chatId: string;
  messageId: number;
};

function credentials(): { botToken: string; chatId: string } | null {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    logger.warn(
      "Telegram credentials are not configured; skipping Telegram action",
    );
    return null;
  }

  return { botToken, chatId };
}

async function callTelegramApi(
  botToken: string,
  method: string,
  body: Record<string, unknown>,
): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/${method}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    );

    // Never log the response body verbatim — it can echo back chat ids and
    // message content; the status code is enough to diagnose issues.
    const payload = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!response.ok) {
      logger.error(
        { status: response.status, method },
        "Telegram API responded with an error",
      );
      return null;
    }

    return payload;
  } catch (err) {
    logger.error({ err, method }, "Failed to reach the Telegram API");
    return null;
  }
}

/**
 * Sends the administrator a notification for a new pending submission with
 * inline "Correct" / "Wrong" buttons. Returns the sent message's chat id and
 * message id so the caller can persist them and later edit the message once
 * a decision is made.
 */
export async function sendApprovalRequest(
  submission: PendingSubmission,
): Promise<SentMessage | null> {
  const creds = credentials();
  if (!creds) return null;

  const text = [
    "📋 New Submission",
    "",
    `Name: ${submission.fullName}`,
    `Phone: ${submission.phone}`,
    `Email: ${submission.email ?? "Not provided"}`,
    "",
    "Status: Pending Review",
  ].join("\n");

  const result = await callTelegramApi(creds.botToken, "sendMessage", {
    chat_id: creds.chatId,
    text,
    reply_markup: {
      inline_keyboard: [
        [
          { text: "✅ Correct", callback_data: `approve:${submission.id}` },
          { text: "❌ Wrong", callback_data: `reject:${submission.id}` },
        ],
      ],
    },
  });

  const message = result?.result as
    | { message_id?: number; chat?: { id?: number } }
    | undefined;

  if (!message?.message_id || message.chat?.id == null) {
    return null;
  }

  return { chatId: String(message.chat.id), messageId: message.message_id };
}

/**
 * Acknowledges a callback query (removes the Telegram client-side loading
 * spinner on the button that was tapped). `text` shows as a brief toast.
 */
export async function answerCallbackQuery(
  callbackQueryId: string,
  text: string,
): Promise<void> {
  const creds = credentials();
  if (!creds) return;

  await callTelegramApi(creds.botToken, "answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    text,
  });
}

/**
 * Rewrites the original approval message to reflect the final decision and
 * removes the inline keyboard so it cannot be actioned again.
 */
export async function reflectDecisionOnMessage(
  message: SentMessage,
  submission: PendingSubmission,
  decision: "approved" | "rejected",
): Promise<void> {
  const creds = credentials();
  if (!creds) return;

  const text = [
    "📋 Submission Reviewed",
    "",
    `Name: ${submission.fullName}`,
    `Phone: ${submission.phone}`,
    `Email: ${submission.email ?? "Not provided"}`,
    "",
    decision === "approved" ? "Status: ✅ Approved" : "Status: ❌ Rejected",
  ].join("\n");

  await callTelegramApi(creds.botToken, "editMessageText", {
    chat_id: message.chatId,
    message_id: message.messageId,
    text,
  });
}

/**
 * Registers (or re-registers) our webhook URL with Telegram so admin button
 * taps are pushed to our server instead of requiring a polling loop.
 * `secretToken` is echoed back by Telegram on every webhook request via the
 * `X-Telegram-Bot-Api-Secret-Token` header, letting us reject spoofed calls.
 */
export async function registerWebhook(
  url: string,
  secretToken: string,
): Promise<boolean> {
  const creds = credentials();
  if (!creds) return false;

  const result = await callTelegramApi(creds.botToken, "setWebhook", {
    url,
    secret_token: secretToken,
    allowed_updates: ["callback_query"],
  });

  return Boolean(result?.ok);
}

export function adminChatId(): string | null {
  return credentials()?.chatId ?? null;
}
