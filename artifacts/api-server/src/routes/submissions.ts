import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, submissionsTable } from "@workspace/db";
import {
  CreateSubmissionBody,
  CreateSubmissionResponse,
  GetSubmissionStatusResponse,
} from "@workspace/api-zod";
import { sendApprovalRequest } from "../lib/telegram";

const router: IRouter = Router();

// Simple, dependency-free email format check. Kept intentionally permissive —
// this is a soft usability check, not a deliverability guarantee.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post("/submissions", async (req, res): Promise<void> => {
  const parsed = CreateSubmissionBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn(
      { errors: parsed.error.message },
      "Invalid submission payload",
    );
    res.status(400).json({ error: "Please check your information and try again." });
    return;
  }

  // Trim whitespace and normalize the optional email; sanitize before storing.
  const fullName = parsed.data.fullName.trim();
  const phone = parsed.data.phone.trim();
  const rawEmail = parsed.data.email?.trim();
  const email = rawEmail ? rawEmail : null;

  if (!fullName) {
    res.status(400).json({ error: "Full name is required." });
    return;
  }

  if (!phone) {
    res.status(400).json({ error: "Phone number is required." });
    return;
  }

  if (email && !EMAIL_PATTERN.test(email)) {
    res.status(400).json({ error: "Please provide a valid email address." });
    return;
  }

  const [submission] = await db
    .insert(submissionsTable)
    .values({ fullName, phone, email })
    .returning();

  if (!submission) {
    req.log.error("Insert returned no row for a new submission");
    res.status(500).json({ error: "Something went wrong. Please try again." });
    return;
  }

  // Notify the administrator via Telegram with Approve/Reject buttons. This
  // never blocks or fails the response — a Telegram outage should not
  // prevent the lead from being saved. Best-effort persist the sent
  // message's identity so the bot can edit it once a decision is made.
  void sendApprovalRequest({
    id: submission.id,
    fullName: submission.fullName,
    phone: submission.phone,
    email: submission.email,
  }).then((sent) => {
    if (!sent) return;
    return db
      .update(submissionsTable)
      .set({ telegramChatId: sent.chatId, telegramMessageId: sent.messageId })
      .where(eq(submissionsTable.id, submission.id));
  }).catch((err) => {
    req.log.error({ err }, "Failed to record Telegram message reference");
  });

  res.status(201).json(CreateSubmissionResponse.parse(submission));
});

// Note: there is intentionally no GET /submissions route. Lead data (name,
// phone, email) must not be readable without authentication/authorization,
// and this app has no admin auth layer yet.

router.get("/submissions/:id/status", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = Number.parseInt(rawId, 10);
  const phone = typeof req.query.phone === "string" ? req.query.phone.trim() : "";

  if (!Number.isInteger(id) || !phone) {
    res.status(400).json({ error: "A valid application id and phone number are required." });
    return;
  }

  const [submission] = await db
    .select()
    .from(submissionsTable)
    .where(eq(submissionsTable.id, id));

  // Require the phone number to match (case-insensitive) so applications
  // cannot be enumerated by id alone — treat any mismatch as "not found".
  if (!submission || submission.phone.trim().toLowerCase() !== phone.toLowerCase()) {
    res.status(404).json({ error: "No matching application found." });
    return;
  }

  res.json(GetSubmissionStatusResponse.parse({ status: submission.status }));
});

export default router;
