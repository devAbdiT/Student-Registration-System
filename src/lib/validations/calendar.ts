import { z } from "zod";

export const CALENDAR_EVENT_TYPES = [
  "REGISTRATION",
  "ADD_DROP",
  "CLASSES_START",
  "EXAM",
  "HOLIDAY",
  "OTHER",
] as const;

export const CALENDAR_EVENT_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "CANCELLED",
] as const;

/**
 * Parses a date/datetime string as Ethiopian time (Africa/Addis_Ababa, UTC+03:00)
 * when no explicit timezone offset is provided.
 */
export function parseAddisAbabaDate(raw: string): Date | null {
  const value = raw.trim();
  if (!value) return null;

  // Already includes Z or +/-HH:MM offset
  if (/(Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // YYYY-MM-DD (date only -> start of day in Africa/Addis_Ababa)
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00+03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  // YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) {
    const normalized = value.length === 16 ? `${value}:00` : value;
    const d = new Date(`${normalized}+03:00`);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  return null;
}

export const calendarEventSchema = z
  .object({
    id: z.string().trim().optional(),
    title: z
      .string()
      .trim()
      .min(2, "Title must be at least 2 characters.")
      .max(120, "Title must be 120 characters or fewer."),
    description: z.string().trim().max(1000).optional(),
    eventType: z.enum(CALENDAR_EVENT_TYPES),
    status: z.enum(CALENDAR_EVENT_STATUSES).default("DRAFT"),
    academicYearId: z.string().trim().optional(),
    semesterId: z.string().trim().optional(),
    startDate: z.string().trim().min(1, "Start date is required."),
    endDate: z.string().trim().min(1, "End date is required."),
  })
  .superRefine((data, ctx) => {
    const start = parseAddisAbabaDate(data.startDate);
    const end = parseAddisAbabaDate(data.endDate);

    if (!start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startDate"],
        message: "Enter a valid start date/time.",
      });
    }
    if (!end) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Enter a valid end date/time.",
      });
    }
    if (start && end && end.getTime() < start.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "End date must be on or after the start date.",
      });
    }
  });

export const registrationPolicySchema = z
  .object({
    semesterId: z.string().trim().min(1, "Select a semester."),
    minCredits: z.coerce
      .number()
      .int("Minimum credits must be a whole number.")
      .min(1, "Minimum credits must be at least 1.")
      .max(40),
    maxCredits: z.coerce
      .number()
      .int("Maximum credits must be a whole number.")
      .min(1, "Maximum credits must be at least 1.")
      .max(40),
    registrationOpenAt: z.string().trim().min(1, "Registration open time is required."),
    registrationCloseAt: z.string().trim().min(1, "Registration close time is required."),
    addDropOpenAt: z.string().trim().min(1, "Add/drop open time is required."),
    addDropCloseAt: z.string().trim().min(1, "Add/drop close time is required."),
    gradeSubmissionDeadline: z.string().trim().optional(),
    allowWaitlist: z.boolean().default(true),
    requireAdvisorApproval: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.maxCredits < data.minCredits) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxCredits"],
        message: "Maximum credits must be greater than or equal to minimum credits.",
      });
    }

    const regOpen = parseAddisAbabaDate(data.registrationOpenAt);
    const regClose = parseAddisAbabaDate(data.registrationCloseAt);
    const addOpen = parseAddisAbabaDate(data.addDropOpenAt);
    const addClose = parseAddisAbabaDate(data.addDropCloseAt);

    if (!regOpen || !regClose) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registrationCloseAt"],
        message: "Enter valid registration window dates.",
      });
    } else if (regClose.getTime() <= regOpen.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registrationCloseAt"],
        message: "Registration close time must be after open time.",
      });
    }

    if (!addOpen || !addClose) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["addDropCloseAt"],
        message: "Enter valid add/drop window dates.",
      });
    } else if (addClose.getTime() <= addOpen.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["addDropCloseAt"],
        message: "Add/drop close time must be after open time.",
      });
    }

    if (data.gradeSubmissionDeadline) {
      const deadline = parseAddisAbabaDate(data.gradeSubmissionDeadline);
      if (!deadline) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gradeSubmissionDeadline"],
          message: "Enter a valid grade submission deadline.",
        });
      } else if (regOpen && deadline.getTime() <= regOpen.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["gradeSubmissionDeadline"],
          message: "Grade deadline must be after registration opens.",
        });
      }
    }
  });

export type CalendarEventInput = z.infer<typeof calendarEventSchema>;
export type RegistrationPolicyInput = z.infer<typeof registrationPolicySchema>;
