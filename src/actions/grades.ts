"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { saveDraftGrades } from "@/lib/services/grades";
import {
  deleteGradeBandSchema,
  saveDraftGradesSchema,
  upsertGradeBandSchema,
  type SaveDraftGradesInput,
  type UpsertGradeBandInput,
} from "@/lib/validations/grades";

export async function upsertGradeBandAction(
  input: UpsertGradeBandInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = upsertGradeBandSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid grade band.",
      };
    }

    const { gradingScaleId, letter, minScore, maxScore, gradePoints, isPassing } =
      parsed.data;

    const band = await prisma.gradeBand.upsert({
      where: { gradingScaleId_letter: { gradingScaleId, letter } },
      update: { minScore, maxScore, gradePoints, isPassing },
      create: { gradingScaleId, letter, minScore, maxScore, gradePoints, isPassing },
      select: { id: true, letter: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "GRADE_BAND_SAVED",
      entityType: "GradeBand",
      entityId: band.id,
      metadata: { letter, minScore, maxScore, gradePoints, isPassing },
    });

    revalidatePath("/dashboard/admin/grading-scale");
    return { ok: true, message: `Saved grade band "${band.letter}".` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to save grade band." };
  }
}

export async function deleteGradeBandAction(input: {
  bandId: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = deleteGradeBandSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid band ID." };
    }

    const deleted = await prisma.gradeBand.delete({
      where: { id: parsed.data.bandId },
      select: { id: true, letter: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "GRADE_BAND_DELETED",
      entityType: "GradeBand",
      entityId: deleted.id,
      metadata: { letter: deleted.letter },
    });

    revalidatePath("/dashboard/admin/grading-scale");
    return { ok: true, message: `Deleted grade band "${deleted.letter}".` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to delete grade band." };
  }
}

export async function saveDraftGradesAction(
  input: SaveDraftGradesInput
): Promise<
  | { ok: true; message: string; missingCount: number }
  | { ok: false; error: string }
> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
    const parsed = saveDraftGradesSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid grade entries.",
      };
    }

    const result = await saveDraftGrades({ actor, input: parsed.data });
    if (!result.ok) {
      return result;
    }

    await logActivity({
      actorId: actor.id,
      action: "GRADE_DRAFT_SAVED",
      entityType: "CourseOffering",
      entityId: parsed.data.offeringId,
      metadata: {
        entryCount: parsed.data.entries.length,
        missingCount: result.missingCount,
      },
    });

    revalidatePath(`/dashboard/instructor/offerings/${parsed.data.offeringId}/grades`);
    return result;
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to save draft grades." };
  }
}
