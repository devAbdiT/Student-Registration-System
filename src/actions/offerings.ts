"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  findInstructorAssignmentClashes,
  findScheduleClashesForSlot,
} from "@/lib/services/offerings";
import {
  addScheduleSlotSchema,
  assignInstructorSchema,
  createOfferingSchema,
  removeScheduleSlotSchema,
  unassignInstructorSchema,
  updateOfferingSchema,
  type AddScheduleSlotInput,
  type AssignInstructorInput,
  type CreateOfferingInput,
  type UpdateOfferingInput,
} from "@/lib/validations/offerings";

export type OfferingActionResult =
  | { ok: true; message: string; warnings?: string[] }
  | { ok: false; error: string };

function handleError(error: unknown): OfferingActionResult {
  if (error instanceof AuthorizationError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: "Unable to complete action." };
}

function revalidateOfferings() {
  revalidatePath("/dashboard/admin/offerings");
  revalidatePath("/dashboard/instructor/offerings");
}

export async function createOfferingAction(
  input: CreateOfferingInput
): Promise<OfferingActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = createOfferingSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid offering data.",
      };
    }

    const { courseId, semesterId, section, capacity, isOpen } = parsed.data;

    const existing = await prisma.courseOffering.findUnique({
      where: {
        courseId_semesterId_section: { courseId, semesterId, section },
      },
      select: { id: true },
    });

    if (existing) {
      return {
        ok: false,
        error: `Section ${section} already exists for this course and semester.`,
      };
    }

    const created = await prisma.courseOffering.create({
      data: {
        courseId,
        semesterId,
        section,
        capacity,
        isOpen,
      },
      select: {
        id: true,
        section: true,
        course: { select: { code: true } },
        semester: { select: { name: true } },
      },
    });

    await logActivity({
      actorId: actor.id,
      action: "OFFERING_CREATED",
      entityType: "CourseOffering",
      entityId: created.id,
      metadata: {
        course: created.course.code,
        semester: created.semester.name,
        section: created.section,
        capacity,
      },
    });

    revalidateOfferings();
    return {
      ok: true,
      message: `Created ${created.course.code} Section ${created.section}.`,
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function updateOfferingCapacityAction(
  input: UpdateOfferingInput
): Promise<OfferingActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = updateOfferingSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid offering update.",
      };
    }

    const { offeringId, capacity, isOpen } = parsed.data;

    const offering = await prisma.courseOffering.findUnique({
      where: { id: offeringId },
      select: {
        id: true,
        section: true,
        enrolledCount: true,
        course: { select: { code: true } },
        _count: {
          select: {
            registrations: { where: { status: "REGISTERED" } },
          },
        },
      },
    });

    if (!offering) {
      return { ok: false, error: "Offering not found." };
    }

    const registeredCount = Math.max(
      offering._count.registrations,
      offering.enrolledCount
    );

    if (capacity < registeredCount) {
      return {
        ok: false,
        error: `Capacity cannot be less than the registered count (${registeredCount}).`,
      };
    }

    await prisma.courseOffering.update({
      where: { id: offeringId },
      data: { capacity, isOpen },
    });

    await logActivity({
      actorId: actor.id,
      action: "OFFERING_UPDATED",
      entityType: "CourseOffering",
      entityId: offeringId,
      metadata: {
        course: offering.course.code,
        section: offering.section,
        capacity,
        isOpen,
        registeredCount,
      },
    });

    revalidateOfferings();
    return {
      ok: true,
      message: `Updated ${offering.course.code} Section ${offering.section} (capacity ${capacity}).`,
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function addScheduleSlotAction(
  input: AddScheduleSlotInput
): Promise<OfferingActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = addScheduleSlotSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid schedule slot.",
      };
    }

    const { offeringId, dayOfWeek, startTime, endTime, room, slotType } =
      parsed.data;

    const offering = await prisma.courseOffering.findUnique({
      where: { id: offeringId },
      select: { id: true, semesterId: true },
    });

    if (!offering) {
      return { ok: false, error: "Offering not found." };
    }

    const warnings = await findScheduleClashesForSlot({
      offeringId,
      semesterId: offering.semesterId,
      dayOfWeek,
      startTime,
      endTime,
      room,
    });

    const slot = await prisma.scheduleSlot.create({
      data: { offeringId, dayOfWeek, startTime, endTime, room, slotType },
      select: { id: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "SCHEDULE_SLOT_ADDED",
      entityType: "ScheduleSlot",
      entityId: slot.id,
      metadata: { offeringId, dayOfWeek, startTime, endTime, room, slotType },
    });

    revalidateOfferings();
    return {
      ok: true,
      message: `Added ${dayOfWeek} ${startTime}-${endTime} (${room}).`,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function removeScheduleSlotAction(input: {
  slotId: string;
}): Promise<OfferingActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = removeScheduleSlotSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid schedule slot ID." };
    }

    await prisma.scheduleSlot.delete({
      where: { id: parsed.data.slotId },
    });

    await logActivity({
      actorId: actor.id,
      action: "SCHEDULE_SLOT_REMOVED",
      entityType: "ScheduleSlot",
      entityId: parsed.data.slotId,
    });

    revalidateOfferings();
    return { ok: true, message: "Schedule slot removed." };
  } catch (error) {
    return handleError(error);
  }
}

export async function assignInstructorAction(
  input: AssignInstructorInput
): Promise<OfferingActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = assignInstructorSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid instructor assignment.",
      };
    }

    const { offeringId, instructorId, isPrimary } = parsed.data;

    const existing = await prisma.instructorAssignment.findUnique({
      where: { offeringId_instructorId: { offeringId, instructorId } },
      select: { id: true },
    });

    if (existing) {
      return {
        ok: false,
        error: "This instructor is already assigned to this offering.",
      };
    }

    const warnings = await findInstructorAssignmentClashes({
      offeringId,
      instructorId,
    });

    const assignment = await prisma.instructorAssignment.create({
      data: { offeringId, instructorId, isPrimary },
      select: { id: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "INSTRUCTOR_ASSIGNED",
      entityType: "InstructorAssignment",
      entityId: assignment.id,
      metadata: { offeringId, instructorId, isPrimary },
    });

    revalidateOfferings();
    return {
      ok: true,
      message: "Instructor assigned to offering.",
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function unassignInstructorAction(input: {
  offeringId: string;
  instructorId: string;
}): Promise<OfferingActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = unassignInstructorSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid assignment parameters." };
    }

    await prisma.instructorAssignment.delete({
      where: {
        offeringId_instructorId: {
          offeringId: parsed.data.offeringId,
          instructorId: parsed.data.instructorId,
        },
      },
    });

    await logActivity({
      actorId: actor.id,
      action: "INSTRUCTOR_UNASSIGNED",
      entityType: "InstructorAssignment",
      metadata: parsed.data,
    });

    revalidateOfferings();
    return { ok: true, message: "Instructor removed from offering." };
  } catch (error) {
    return handleError(error);
  }
}
