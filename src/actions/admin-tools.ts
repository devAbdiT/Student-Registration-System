"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { planSemesterRollover, type RolloverPlan } from "@/lib/services/admin-tools-core";

const settingSchema = z.object({
  key: z.string().trim().min(2).max(80),
  value: z.union([z.string(), z.boolean(), z.number()]),
  description: z.string().trim().max(300).optional(),
});

const rolloverSchema = z.object({
  fromSemesterId: z.string().trim().min(1),
  toSemesterId: z.string().trim().min(1),
  dryRun: z.boolean().default(true),
});

const delegationSchema = z
  .object({
    delegateId: z.string().trim().min(1),
    roleLabel: z.string().trim().min(2).max(80),
    departmentId: z.string().trim().optional(),
    startsAt: z.string().min(1),
    endsAt: z.string().min(1),
  })
  .refine((d) => new Date(d.endsAt) > new Date(d.startsAt), {
    path: ["endsAt"],
    message: "End date must be after start date.",
  });

const softDeleteSchema = z.object({
  courseId: z.string().trim().min(1),
});

const dataRequestReviewSchema = z.object({
  requestId: z.string().trim().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export async function upsertSystemSettingAction(input: {
  key: string;
  value: string | boolean | number;
  description?: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = settingSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid setting." };
    }

    await prisma.systemSetting.upsert({
      where: { key: parsed.data.key },
      update: {
        value: parsed.data.value,
        description: parsed.data.description,
        updatedById: actor.id,
      },
      create: {
        key: parsed.data.key,
        value: parsed.data.value,
        description: parsed.data.description,
        updatedById: actor.id,
      },
    });

    await logActivity({
      actorId: actor.id,
      action: "SYSTEM_SETTING_UPDATED",
      entityType: "SystemSetting",
      entityId: parsed.data.key,
      metadata: { key: parsed.data.key, value: parsed.data.value },
    });

    revalidatePath("/dashboard/admin/settings");
    revalidatePath("/");
    return { ok: true, message: `Saved setting "${parsed.data.key}".` };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to save setting." };
  }
}

export async function createActingDelegationAction(input: {
  delegateId: string;
  roleLabel: string;
  departmentId?: string;
  startsAt: string;
  endsAt: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = delegationSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid delegation." };
    }

    const delegation = await prisma.actingDelegation.create({
      data: {
        delegatorId: actor.id,
        delegateId: parsed.data.delegateId,
        roleLabel: parsed.data.roleLabel,
        departmentId: parsed.data.departmentId || null,
        startsAt: new Date(parsed.data.startsAt),
        endsAt: new Date(parsed.data.endsAt),
        isActive: true,
      },
      select: { id: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "ACTING_DELEGATION_CREATED",
      entityType: "ActingDelegation",
      entityId: delegation.id,
      metadata: { delegateId: parsed.data.delegateId, roleLabel: parsed.data.roleLabel },
    });

    revalidatePath("/dashboard/admin/settings");
    return { ok: true, message: "Acting delegation created." };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to create delegation." };
  }
}

/**
 * Runs a semester rollover wizard.
 * When `dryRun === true`, NO academic records or active semester flags are changed!
 */
export async function runSemesterRolloverAction(input: {
  fromSemesterId: string;
  toSemesterId: string;
  dryRun: boolean;
}): Promise<
  { ok: true; dryRun: boolean; plan: RolloverPlan } | { ok: false; error: string }
> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = rolloverSchema.safeParse(input);
    if (!parsed.success || parsed.data.fromSemesterId === parsed.data.toSemesterId) {
      return { ok: false, error: "Select two distinct semesters." };
    }

    const [unpublishedGradeSheets, eligibleStudentsForPromotion, activeHoldsToCarryOver] =
      await Promise.all([
        prisma.gradeSheet.count({
          where: {
            offering: { semesterId: parsed.data.fromSemesterId },
            status: { not: "PUBLISHED" },
          },
        }),
        prisma.studentProfile.count({
          where: { academicStatus: "ACTIVE" },
        }),
        prisma.academicHold.count({
          where: { isActive: true },
        }),
      ]);

    const plan = planSemesterRollover({
      unpublishedGradeSheets,
      eligibleStudentsForPromotion,
      activeHoldsToCarryOver,
    });

    if (parsed.data.dryRun) {
      await prisma.semesterRolloverRun.create({
        data: {
          fromSemesterId: parsed.data.fromSemesterId,
          toSemesterId: parsed.data.toSemesterId,
          isDryRun: true,
          unpublishedSheetsCount: plan.unpublishedGradeSheets,
          promotedStudentsCount: plan.promotedStudents,
          carriedHoldsCount: plan.carriedOverHolds,
          executedById: actor.id,
          summary: { warnings: plan.warnings, canExecute: plan.canExecute },
        },
      });
      await logActivity({
        actorId: actor.id,
        action: "SEMESTER_ROLLOVER_DRY_RUN",
        entityType: "Semester",
        entityId: parsed.data.toSemesterId,
        metadata: { ...plan },
      });
      return { ok: true, dryRun: true, plan };
    }

    if (!plan.canExecute) {
      return {
        ok: false,
        error: `Cannot execute rollover: ${plan.warnings.join(" ")}`,
      };
    }

    await prisma.$transaction([
      prisma.semester.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      }),
      prisma.semester.update({
        where: { id: parsed.data.toSemesterId },
        data: { isActive: true },
      }),
      prisma.semesterRolloverRun.create({
        data: {
          fromSemesterId: parsed.data.fromSemesterId,
          toSemesterId: parsed.data.toSemesterId,
          isDryRun: false,
          unpublishedSheetsCount: 0,
          promotedStudentsCount: plan.promotedStudents,
          carriedHoldsCount: plan.carriedOverHolds,
          executedById: actor.id,
          summary: { warnings: plan.warnings },
        },
      }),
    ]);

    await logActivity({
      actorId: actor.id,
      action: "SEMESTER_ROLLOVER_EXECUTED",
      entityType: "Semester",
      entityId: parsed.data.toSemesterId,
      metadata: {
        fromSemesterId: parsed.data.fromSemesterId,
        promotedStudents: plan.promotedStudents,
        carriedOverHolds: plan.carriedOverHolds,
      },
    });

    revalidatePath("/dashboard/admin/settings");
    return { ok: true, dryRun: false, plan };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to run semester rollover." };
  }
}

export async function softDeleteCourseAction(input: {
  courseId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = softDeleteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid course ID." };

    await prisma.course.update({
      where: { id: parsed.data.courseId },
      data: { isActive: false, deletedAt: new Date() },
    });

    await logActivity({
      actorId: actor.id,
      action: "COURSE_SOFT_DELETED",
      entityType: "Course",
      entityId: parsed.data.courseId,
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to archive course." };
  }
}

export async function restoreCourseAction(input: {
  courseId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = softDeleteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid course ID." };

    await prisma.course.update({
      where: { id: parsed.data.courseId },
      data: { isActive: true, deletedAt: null },
    });

    await logActivity({
      actorId: actor.id,
      action: "COURSE_RESTORED",
      entityType: "Course",
      entityId: parsed.data.courseId,
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to restore course." };
  }
}

export async function reviewDataRequestAction(input: {
  requestId: string;
  decision: "APPROVED" | "REJECTED";
  reviewNote?: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = dataRequestReviewSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid review input." };

    await prisma.personalDataRequest.update({
      where: { id: parsed.data.requestId },
      data: {
        status: parsed.data.decision,
        reviewedById: actor.id,
        reviewedAt: new Date(),
        reviewNote: parsed.data.reviewNote || null,
      },
    });

    await logActivity({
      actorId: actor.id,
      action: `DATA_REQUEST_${parsed.data.decision}`,
      entityType: "PersonalDataRequest",
      entityId: parsed.data.requestId,
    });

    revalidatePath("/dashboard/admin/settings");
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to review personal data request." };
  }
}
