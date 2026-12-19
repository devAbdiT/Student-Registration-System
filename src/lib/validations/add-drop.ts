import { z } from "zod";

export const createAddDropRequestSchema = z.object({
  offeringId: z.string().trim().min(1, "Select a course offering."),
  type: z.enum(["ADD", "DROP"]),
  reason: z
    .string()
    .trim()
    .min(5, "Please provide a reason (at least 5 characters).")
    .max(500, "Reason must be 500 characters or fewer."),
});

export type CreateAddDropRequestInput = z.infer<
  typeof createAddDropRequestSchema
>;
