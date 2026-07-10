import { logger } from "./logger";

/**
 * Sends a formatted notification to the administrator's Telegram chat
 * whenever a new lead form submission is received.
 *
 * Reads credentials from environment variables — never hard-code tokens.
 * Failures are logged (without leaking the bot token) and swallowed so a
 * Telegram outage never blocks the submission from being saved.
 */
export async function notifyTelegram(submission: {
  fullName: string;
  phone: string;
  email: string | null;
}): Promise<void> {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    logger.warn(
      "Telegram credentials are not configured; skipping notification",
    );
    return;
  }

  const text = [
    "📋 New Submission",
    "",
    `Name: ${submission.fullName}`,
    `Phone: ${submission.phone}`,
    `Email: ${submission.email ?? "Not provided"}`,
    "",
    "Status: Pending Review",
  ].join("\n");

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text }),
      },
    );

    if (!response.ok) {
      // Never log the response body verbatim — it can echo back the chat_id
      // and message content; the status code is enough to diagnose issues.
      logger.error(
        { status: response.status },
        "Telegram API responded with an error",
      );
    }
  } catch (err) {
    logger.error({ err }, "Failed to reach the Telegram API");
  }
}
