import { z } from "zod";

export const FEEDBACK_CATEGORIES = [
  "REGISTRATION",
  "GRADES",
  "SCHEDULE",
  "SYSTEM",
  "OTHER",
] as const;

export const FEEDBACK_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "RESPONDED",
  "RESOLVED",
] as const;

export const submitFeedbackSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, "Subject must be at least 3 characters.")
    .max(150, "Subject must be 150 characters or fewer."),
  category: z.enum(FEEDBACK_CATEGORIES),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters.")
    .max(2000, "Message must be 2000 characters or fewer."),
});

export const replyFeedbackSchema = z.object({
  feedbackId: z.string().trim().min(1, "Feedback ID is required."),
  message: z
    .string()
    .trim()
    .min(2, "Response must be at least 2 characters.")
    .max(2000, "Response must be 2000 characters or fewer."),
});

export const updateFeedbackStatusSchema = z.object({
  feedbackId: z.string().trim().min(1, "Feedback ID is required."),
  status: z.enum(FEEDBACK_STATUSES),
});

export type SubmitFeedbackInput = z.infer<typeof submitFeedbackSchema>;
export type ReplyFeedbackInput = z.infer<typeof replyFeedbackSchema>;
export type UpdateFeedbackStatusInput = z.infer<
  typeof updateFeedbackStatusSchema
>;
