import { z } from "zod";

export const HOLD_TYPES = [
  "FINANCIAL",
  "ACADEMIC",
  "DISCIPLINARY",
  "ADMINISTRATIVE",
] as const;

export const updateStudentRecordSchema = z.object({
  studentProfileId: z.string().trim().min(1),
  departmentId: z.string().trim().min(1, "Select a department."),
  admissionYear: z.coerce.number().int().min(1990).max(2100),
  yearLevel: z.coerce.number().int().min(1).max(7),
  programType: z.string().trim().min(2).max(40),
});

export const updateInstructorRecordSchema = z.object({
  instructorProfileId: z.string().trim().min(1),
  departmentId: z.string().trim().min(1, "Select a department."),
  academicRank: z.string().trim().max(80).optional(),
  officeLocation: z.string().trim().max(80).optional(),
});

export const placeHoldSchema = z.object({
  studentId: z.string().trim().min(1, "Select a student."),
  type: z.enum(HOLD_TYPES),
  reason: z
    .string()
    .trim()
    .min(5, "Reason must be at least 5 characters.")
    .max(500, "Reason must be 500 characters or fewer."),
  isBlocking: z.boolean().default(true),
});

export const releaseHoldSchema = z.object({
  holdId: z.string().trim().min(1, "Hold ID is required."),
});

export type UpdateStudentRecordInput = z.infer<typeof updateStudentRecordSchema>;
export type UpdateInstructorRecordInput = z.infer<
  typeof updateInstructorRecordSchema
>;
export type PlaceHoldInput = z.infer<typeof placeHoldSchema>;
