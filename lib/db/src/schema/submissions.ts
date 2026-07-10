import { integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

// Lead form submissions collected from the public landing page.
export const submissionsTable = pgTable("submissions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  // Lifecycle status for the admin's review workflow: "pending" | "approved" | "rejected".
  status: text("status").notNull().default("pending"),
  // Identifies the Telegram approval message so it can be edited (buttons
  // removed, decision reflected) once the administrator responds.
  telegramChatId: text("telegram_chat_id"),
  telegramMessageId: integer("telegram_message_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertSubmissionSchema = createInsertSchema(
  submissionsTable,
).omit({ createdAt: true, status: true });
export type InsertSubmission = z.infer<typeof insertSubmissionSchema>;
export type Submission = typeof submissionsTable.$inferSelect;
