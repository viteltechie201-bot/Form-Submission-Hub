import { Router, type IRouter } from "express";
import { handleCallbackQuery, webhookSecret, type CallbackQuery } from "../lib/telegramBot";

const router: IRouter = Router();

router.post("/telegram/callback", async (req, res): Promise<void> => {
  // Telegram echoes back the secret token we registered via setWebhook in
  // this header on every webhook request. Reject anything that doesn't
  // present it — this is the only thing standing between the public
  // internet and our admin approval logic.
  const secretHeader = req.get("X-Telegram-Bot-Api-Secret-Token");
  if (secretHeader !== webhookSecret) {
    req.log.warn("Rejected Telegram webhook request with invalid secret token");
    res.sendStatus(401);
    return;
  }

  const callbackQuery = req.body?.callback_query as CallbackQuery | undefined;
  if (callbackQuery) {
    await handleCallbackQuery(callbackQuery);
  }

  // Telegram only cares that we respond 200 promptly; the actual reply to
  // the admin is sent separately via answerCallbackQuery/editMessageText.
  res.sendStatus(200);
});

export default router;
