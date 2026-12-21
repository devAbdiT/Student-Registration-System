"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/services/notifications";
import {
  placeHoldSchema,
  releaseHoldSchema,
  updateInstructorRecordSchema,
  updateStudentRecordSchema,
  type PlaceHoldInput,
  type UpdateInstructorRecordInput,
  type UpdateStudentRecordInput,
} from "@/lib/validations/records-holds";

export async function updateStudentRecordAction(
  input: UpdateStudentRecordInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = updateStudentRecordSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid student record.",
      };
    }

    const updated = await prisma.studentProfile.update({
      where: { id: parsed.data.studentProfileId },
      data: {
        departmentId: parsed.data.departmentId,
        admissionYear: parsed.data.admissionYear,
        yearLevel: parsed.data.yearLevel,
        programType: parsed.data.programType.toUpperCase(),
      },
      select: { id: true, user: { select: { email: true } } },
    });

    await logActivity({
      actorId: actor.id,
      action: "STUDENT_RECORD_UPDATED",
      entityType: "StudentProfile",
      entityId: updated.id,
      metadata: {
        email: updated.user.email,
        departmentId: parsed.data.departmentId,
        yearLevel: parsed.data.yearLevel,
        admissionYear: parsed.data.admissionYear,
      },
    });

    revalidatePath("/dashboard/admin/records");
    return { ok: true, message: `Updated record for ${updated.user.email}.` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to update student record." };
  }
}

export async function updateInstructorRecordAction(
  input: UpdateInstructorRecordInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = updateInstructorRecordSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid instructor record.",
      };
    }

    const updated = await prisma.instructorProfile.update({
      where: { id: parsed.data.instructorProfileId },
      data: {
        departmentId: parsed.data.departmentId,
        academicRank: parsed.data.academicRank || null,
        officeLocation: parsed.data.officeLocation || null,
      },
      select: { id: true, user: { select: { email: true } } },
    });

    await logActivity({
      actorId: actor.id,
      action: "INSTRUCTOR_RECORD_UPDATED",
      entityType: "InstructorProfile",
      entityId: updated.id,
      metadata: {
        email: updated.user.email,
        departmentId: parsed.data.departmentId,
        academicRank: parsed.data.academicRank || null,
      },
    });

    revalidatePath("/dashboard/admin/records");
    return { ok: true, message: `Updated record for ${updated.user.email}.` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to update instructor record." };
  }
}

export async function placeHoldAction(
  input: PlaceHoldInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = placeHoldSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid hold details.",
      };
    }

    const student = await prisma.studentProfile.findUnique({
      where: { id: parsed.data.studentId },
      select: { id: true, userId: true, user: { select: { email: true } } },
    });
    if (!student) {
      return { ok: false, error: "Student profile not found." };
    }

    const hold = await prisma.academicHold.create({
      data: {
        studentId: student.id,
        placedById: actor.id,
        type: parsed.data.type,
        reason: parsed.data.reason,
        isBlocking: parsed.data.isBlocking,
        isActive: true,
      },
      select: { id: true },
    });

    await createNotification({
      userId: student.userId,
      title: `${parsed.data.type} Hold Placed`,
      message: `${
        parsed.data.isBlocking ? "Blocking" : "Non-blocking"
      } hold placed on your account: ${parsed.data.reason}`,
      link: "/dashboard/student",
    });

    await logActivity({
      actorId: actor.id,
      action: "HOLD_PLACED",
      entityType: "AcademicHold",
      entityId: hold.id,
      metadata: {
        studentEmail: student.user.email,
        type: parsed.data.type,
        isBlocking: parsed.data.isBlocking,
      },
    });

    revalidatePath("/dashboard/registrar/holds");
    revalidatePath("/dashboard/student/courses");
    revalidatePath("/dashboard/notifications");
    return {
      ok: true,
      message: `Placed ${parsed.data.type} hold on ${student.user.email}.`,
    };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to place academic hold." };
  }
}

export async function releaseHoldAction(input: {
  holdId: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = releaseHoldSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid hold ID." };
    }

    const hold = await prisma.academicHold.findUnique({
      where: { id: parsed.data.holdId },
      select: {
        id: true,
        isActive: true,
        type: true,
        student: { select: { userId: true, user: { select: { email: true } } } },
      },
    });

    if (!hold) {
      return { ok: false, error: "Academic hold not found." };
    }
    if (!hold.isActive) {
      return { ok: false, error: "This hold has already been released." };
    }

    await prisma.academicHold.update({
      where: { id: hold.id },
      data: {
        isActive: false,
        liftedById: actor.id,
        liftedAt: new Date(),
      },
    });

    await createNotification({
      userId: hold.student.userId,
      title: `${hold.type} Hold Released`,
      message: "An academic hold on your account has been released.",
      link: "/dashboard/student/courses",
    });

    await logActivity({
      actorId: actor.id,
      action: "HOLD_RELEASED",
      entityType: "AcademicHold",
      entityId: hold.id,
      metadata: {
        studentEmail: hold.student.user.email,
        type: hold.type,
      },
    });

    revalidatePath("/dashboard/registrar/holds");
    revalidatePath("/dashboard/student/courses");
    revalidatePath("/dashboard/notifications");
    return {
      ok: true,
      message: `Released ${hold.type} hold for ${hold.student.user.email}.`,
    };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to release academic hold." };
  }
}
