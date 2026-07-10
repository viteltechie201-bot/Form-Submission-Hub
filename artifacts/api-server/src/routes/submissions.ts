import { Router, type IRouter } from "express";
import { db, submissionsTable } from "@workspace/db";
import { CreateSubmissionBody, CreateSubmissionResponse } from "@workspace/api-zod";
import { notifyTelegram } from "../lib/telegram";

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

  // Notify the administrator via Telegram. This never blocks or fails the
  // response — a Telegram outage should not prevent the lead from being saved.
  void notifyTelegram({
    fullName: submission.fullName,
    phone: submission.phone,
    email: submission.email,
  });

  res.status(201).json(CreateSubmissionResponse.parse(submission));
});

// Note: there is intentionally no GET /submissions route. Lead data (name,
// phone, email) must not be readable without authentication/authorization,
// and this app has no admin auth layer yet.

export default router;
