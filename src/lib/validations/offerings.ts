import { z } from "zod";

export const DAYS_OF_WEEK = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export const SLOT_TYPES = ["LECTURE", "LAB", "TUTORIAL"] as const;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(time: string): number {
  const match = TIME_PATTERN.exec(time);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export const createOfferingSchema = z.object({
  courseId: z.string().trim().min(1, "Select a course."),
  semesterId: z.string().trim().min(1, "Select a semester."),
  section: z
    .string()
    .trim()
    .min(1, "Section is required.")
    .max(20, "Section must be 20 characters or fewer.")
    .transform((v) => v.toUpperCase()),
  capacity: z.coerce
    .number()
    .int("Capacity must be a whole number.")
    .min(1, "Capacity must be at least 1.")
    .max(1000, "Capacity must be 1000 or fewer."),
  isOpen: z.boolean().default(true),
});

export const updateOfferingSchema = z.object({
  offeringId: z.string().trim().min(1, "Offering ID is required."),
  capacity: z.coerce
    .number()
    .int("Capacity must be a whole number.")
    .min(1, "Capacity must be at least 1.")
    .max(1000, "Capacity must be 1000 or fewer."),
  isOpen: z.boolean(),
});

export const addScheduleSlotSchema = z
  .object({
    offeringId: z.string().trim().min(1, "Offering ID is required."),
    dayOfWeek: z.enum(DAYS_OF_WEEK),
    startTime: z
      .string()
      .trim()
      .regex(TIME_PATTERN, "Use 24-hour HH:MM format (e.g. 08:30)."),
    endTime: z
      .string()
      .trim()
      .regex(TIME_PATTERN, "Use 24-hour HH:MM format (e.g. 10:30)."),
    room: z
      .string()
      .trim()
      .min(1, "Room is required.")
      .max(50, "Room must be 50 characters or fewer."),
    slotType: z.enum(SLOT_TYPES).default("LECTURE"),
  })
  .superRefine((data, ctx) => {
    const start = parseTimeToMinutes(data.startTime);
    const end = parseTimeToMinutes(data.endTime);
    if (start >= 0 && end >= 0 && end <= start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endTime"],
        message: "End time must be after start time.",
      });
    }
  });

export const removeScheduleSlotSchema = z.object({
  slotId: z.string().trim().min(1, "Schedule slot ID is required."),
});

export const assignInstructorSchema = z.object({
  offeringId: z.string().trim().min(1, "Offering ID is required."),
  instructorId: z.string().trim().min(1, "Select an instructor."),
  isPrimary: z.boolean().default(true),
});

export const unassignInstructorSchema = z.object({
  offeringId: z.string().trim().min(1, "Offering ID is required."),
  instructorId: z.string().trim().min(1, "Instructor ID is required."),
});

export type CreateOfferingInput = z.infer<typeof createOfferingSchema>;
export type UpdateOfferingInput = z.infer<typeof updateOfferingSchema>;
export type AddScheduleSlotInput = z.infer<typeof addScheduleSlotSchema>;
export type AssignInstructorInput = z.infer<typeof assignInstructorSchema>;
