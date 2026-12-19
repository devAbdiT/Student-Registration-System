import { z } from "zod";

export const upsertGradeBandSchema = z
  .object({
    gradingScaleId: z.string().trim().min(1, "Grading scale is required."),
    letter: z
      .string()
      .trim()
      .min(1, "Letter grade is required.")
      .max(5, "Letter grade must be 5 characters or fewer.")
      .transform((v) => v.toUpperCase()),
    minScore: z.coerce
      .number()
      .min(0, "Minimum score must be between 0 and 100.")
      .max(100, "Minimum score must be between 0 and 100."),
    maxScore: z.coerce
      .number()
      .min(0, "Maximum score must be between 0 and 100.")
      .max(100, "Maximum score must be between 0 and 100."),
    gradePoints: z.coerce
      .number()
      .min(0, "Grade points must be between 0 and 4.0.")
      .max(4, "Grade points must be between 0 and 4.0."),
    isPassing: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.maxScore < data.minScore) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxScore"],
        message: "Maximum score must be greater than or equal to minimum score.",
      });
    }
  });

export const deleteGradeBandSchema = z.object({
  bandId: z.string().trim().min(1, "Band ID is required."),
});

export const draftGradeEntrySchema = z.object({
  registrationId: z.string().trim().min(1, "Registration ID is required."),
  numericScore: z
    .union([
      z.coerce
        .number()
        .min(0, "Score must be between 0 and 100.")
        .max(100, "Score must be between 0 and 100."),
      z.null(),
    ])
    .optional(),
  letterGrade: z
    .string()
    .trim()
    .max(5)
    .transform((v) => (v ? v.toUpperCase() : null))
    .nullable()
    .optional(),
  remarks: z.string().trim().max(200).nullable().optional(),
});

export const saveDraftGradesSchema = z.object({
  offeringId: z.string().trim().min(1, "Offering ID is required."),
  entries: z.array(draftGradeEntrySchema).min(1, "No grade rows submitted."),
});

export type UpsertGradeBandInput = z.infer<typeof upsertGradeBandSchema>;
export type SaveDraftGradesInput = z.infer<typeof saveDraftGradesSchema>;
