"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  calendarEventSchema,
  parseAddisAbabaDate,
  registrationPolicySchema,
  type CalendarEventInput,
  type RegistrationPolicyInput,
} from "@/lib/validations/calendar";

export type CalendarActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

function handleError(error: unknown): CalendarActionResult {
  if (error instanceof AuthorizationError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: "Unable to complete action." };
}

function revalidateCalendar() {
  revalidatePath("/dashboard/admin/calendar");
  revalidatePath("/dashboard/registrar/calendar");
}

export async function createCalendarEventAction(
  input: CalendarEventInput
): Promise<CalendarActionResult> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = calendarEventSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid calendar event.",
      };
    }

    const startDate = parseAddisAbabaDate(parsed.data.startDate)!;
    const endDate = parseAddisAbabaDate(parsed.data.endDate)!;

    const created = await prisma.calendarEvent.create({
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        eventType: parsed.data.eventType,
        status: parsed.data.status,
        academicYearId: parsed.data.academicYearId || null,
        semesterId: parsed.data.semesterId || null,
        startDate,
        endDate,
        createdById: actor.id,
      },
      select: { id: true, title: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "CALENDAR_EVENT_CREATED",
      entityType: "CalendarEvent",
      entityId: created.id,
      metadata: { title: created.title },
    });

    revalidateCalendar();
    return { ok: true, message: `Created event "${created.title}".` };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateCalendarEventAction(
  input: CalendarEventInput
): Promise<CalendarActionResult> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = calendarEventSchema.safeParse(input);
    if (!parsed.success || !parsed.data.id) {
      return {
        ok: false,
        error:
          (!parsed.success && parsed.error.issues[0]?.message) ||
          "Invalid calendar event.",
      };
    }

    const startDate = parseAddisAbabaDate(parsed.data.startDate)!;
    const endDate = parseAddisAbabaDate(parsed.data.endDate)!;

    const updated = await prisma.calendarEvent.update({
      where: { id: parsed.data.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        eventType: parsed.data.eventType,
        status: parsed.data.status,
        academicYearId: parsed.data.academicYearId || null,
        semesterId: parsed.data.semesterId || null,
        startDate,
        endDate,
      },
      select: { id: true, title: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "CALENDAR_EVENT_UPDATED",
      entityType: "CalendarEvent",
      entityId: updated.id,
      metadata: { title: updated.title },
    });

    revalidateCalendar();
    return { ok: true, message: `Updated event "${updated.title}".` };
  } catch (error) {
    return handleError(error);
  }
}

const deleteEventSchema = z.object({
  id: z.string().trim().min(1, "Event ID is required."),
});

export async function deleteCalendarEventAction(input: {
  id: string;
}): Promise<CalendarActionResult> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = deleteEventSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Event ID is required." };
    }

    const deleted = await prisma.calendarEvent.delete({
      where: { id: parsed.data.id },
      select: { id: true, title: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "CALENDAR_EVENT_DELETED",
      entityType: "CalendarEvent",
      entityId: deleted.id,
      metadata: { title: deleted.title },
    });

    revalidateCalendar();
    return { ok: true, message: `Deleted event "${deleted.title}".` };
  } catch (error) {
    return handleError(error);
  }
}

export async function upsertRegistrationPolicyAction(
  input: RegistrationPolicyInput
): Promise<CalendarActionResult> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = registrationPolicySchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error:
          parsed.error.issues[0]?.message || "Invalid registration policy.",
      };
    }

    const registrationOpenAt = parseAddisAbabaDate(
      parsed.data.registrationOpenAt
    )!;
    const registrationCloseAt = parseAddisAbabaDate(
      parsed.data.registrationCloseAt
    )!;
    const addDropOpenAt = parseAddisAbabaDate(parsed.data.addDropOpenAt)!;
    const addDropCloseAt = parseAddisAbabaDate(parsed.data.addDropCloseAt)!;
    const gradeSubmissionDeadline = parsed.data.gradeSubmissionDeadline
      ? parseAddisAbabaDate(parsed.data.gradeSubmissionDeadline)
      : null;

    const policy = await prisma.registrationPolicy.upsert({
      where: { semesterId: parsed.data.semesterId },
      update: {
        minCredits: parsed.data.minCredits,
        maxCredits: parsed.data.maxCredits,
        registrationOpenAt,
        registrationCloseAt,
        addDropOpenAt,
        addDropCloseAt,
        gradeSubmissionDeadline,
        allowWaitlist: parsed.data.allowWaitlist,
        requireAdvisorApproval: parsed.data.requireAdvisorApproval,
      },
      create: {
        semesterId: parsed.data.semesterId,
        minCredits: parsed.data.minCredits,
        maxCredits: parsed.data.maxCredits,
        registrationOpenAt,
        registrationCloseAt,
        addDropOpenAt,
        addDropCloseAt,
        gradeSubmissionDeadline,
        allowWaitlist: parsed.data.allowWaitlist,
        requireAdvisorApproval: parsed.data.requireAdvisorApproval,
      },
      select: { id: true, semesterId: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "REGISTRATION_POLICY_SAVED",
      entityType: "RegistrationPolicy",
      entityId: policy.id,
      metadata: {
        semesterId: policy.semesterId,
        minCredits: parsed.data.minCredits,
        maxCredits: parsed.data.maxCredits,
        requireAdvisorApproval: parsed.data.requireAdvisorApproval,
      },
    });

    revalidateCalendar();
    return {
      ok: true,
      message: "Registration settings saved (Africa/Addis_Ababa time).",
    };
  } catch (error) {
    return handleError(error);
  }
}
