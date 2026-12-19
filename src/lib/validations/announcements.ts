import { z } from "zod";
import { parseAddisAbabaDate } from "@/lib/validations/calendar";

export const ANNOUNCEMENT_PRIORITIES = ["NORMAL", "IMPORTANT", "HIGH"] as const;
export const ANNOUNCEMENT_TARGET_ROLES = [
  "ALL",
  "STUDENT",
  "INSTRUCTOR",
  "REGISTRAR",
  "ADMIN",
] as const;

export const announcementInputSchema = z
  .object({
    id: z.string().trim().optional(),
    title: z
      .string()
      .trim()
      .min(2, "Title must be at least 2 characters.")
      .max(150, "Title must be 150 characters or fewer."),
    body: z
      .string()
      .trim()
      .min(5, "Content must be at least 5 characters.")
      .max(4000, "Content must be 4000 characters or fewer."),
    priority: z.enum(ANNOUNCEMENT_PRIORITIES).default("NORMAL"),
    targetRole: z.enum(ANNOUNCEMENT_TARGET_ROLES).default("ALL"),
    expiresAt: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.expiresAt) {
      const parsed = parseAddisAbabaDate(data.expiresAt);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["expiresAt"],
          message: "Enter a valid expiry date/time.",
        });
      } else if (parsed.getTime() <= Date.now()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["expiresAt"],
          message: "Expiry date must be in the future.",
        });
      }
    }
  });

export type AnnouncementInput = z.infer<typeof announcementInputSchema>;
