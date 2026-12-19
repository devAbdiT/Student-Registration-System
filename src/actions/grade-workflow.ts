"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import {
  publishGradeSheet,
  requestGradeChange,
  reviewGradeChange,
  reviewGradeSheet,
  submitGradeSheet,
} from "@/lib/services/grade-workflow";

const offeringIdSchema = z.object({ offeringId: z.string().trim().min(1) });
const sheetReviewSchema = z.object({
  gradeSheetId: z.string().trim().min(1),
  decision: z.enum(["APPROVE", "RETURN"]),
  comment: z.string().trim().max(500).optional(),
});
const sheetIdSchema = z.object({ gradeSheetId: z.string().trim().min(1) });
const gradeChangeRequestSchema = z.object({
  gradeId: z.string().trim().min(1),
  newLetter: z.string().trim().min(1).max(5),
  newScore: z.union([z.coerce.number().min(0).max(100), z.null()]).optional(),
  reason: z.string().trim().min(5, "Reason must be at least 5 characters.").max(500),
});
const gradeChangeReviewSchema = z.object({
  gradeChangeId: z.string().trim().min(1),
  decision: z.enum(["APPROVE", "REJECT"]),
});

function revalidateGrades(offeringId?: string) {
  revalidatePath("/dashboard/instructor/grade-sheets");
  revalidatePath("/dashboard/instructor/offerings");
  if (offeringId) {
    revalidatePath(`/dashboard/instructor/offerings/${offeringId}/grades`);
  }
}

export async function submitGradeSheetAction(input: {
  offeringId: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
    const parsed = offeringIdSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid offering ID." };
    }

    const res = await submitGradeSheet({
      actor,
      offeringId: parsed.data.offeringId,
    });
    if (!res.ok) return res;

    await logActivity({
      actorId: actor.id,
      action: "GRADE_SHEET_SUBMITTED",
      entityType: "GradeSheet",
      entityId: res.gradeSheetId,
      metadata: { offeringId: parsed.data.offeringId },
    });

    revalidateGrades(parsed.data.offeringId);
    return { ok: true, message: res.message };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to submit grade sheet." };
  }
}

export async function reviewGradeSheetAction(input: {
  gradeSheetId: string;
  decision: "APPROVE" | "RETURN";
  comment?: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
    const parsed = sheetReviewSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid review input." };
    }

    const res = await reviewGradeSheet({ actor, ...parsed.data });
    if (!res.ok) return res;

    await logActivity({
      actorId: actor.id,
      action:
        parsed.data.decision === "APPROVE"
          ? "GRADE_SHEET_APPROVED"
          : "GRADE_SHEET_RETURNED",
      entityType: "GradeSheet",
      entityId: parsed.data.gradeSheetId,
      metadata: { comment: parsed.data.comment ?? null },
    });

    revalidateGrades();
    return res;
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to review grade sheet." };
  }
}

export async function publishGradeSheetAction(input: {
  gradeSheetId: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = sheetIdSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid grade sheet ID." };
    }

    const res = await publishGradeSheet({ actor, ...parsed.data });
    if (!res.ok) return res;

    await logActivity({
      actorId: actor.id,
      action: "GRADE_SHEET_PUBLISHED",
      entityType: "GradeSheet",
      entityId: parsed.data.gradeSheetId,
    });

    revalidateGrades();
    return res;
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to publish grade sheet." };
  }
}

export async function requestGradeChangeAction(input: {
  gradeId: string;
  newLetter: string;
  newScore?: number | null;
  reason: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
    const parsed = gradeChangeRequestSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid grade change request.",
      };
    }

    const res = await requestGradeChange({ actor, ...parsed.data });
    if (!res.ok) return res;

    await logActivity({
      actorId: actor.id,
      action: "GRADE_CHANGE_REQUESTED",
      entityType: "GradeChange",
      entityId: res.gradeChangeId,
      metadata: {
        gradeId: parsed.data.gradeId,
        newLetter: parsed.data.newLetter,
        reason: parsed.data.reason,
      },
    });

    revalidateGrades();
    return { ok: true, message: res.message };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to request grade change." };
  }
}

export async function reviewGradeChangeAction(input: {
  gradeChangeId: string;
  decision: "APPROVE" | "REJECT";
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
    const parsed = gradeChangeReviewSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid review input." };
    }

    const res = await reviewGradeChange({ actor, ...parsed.data });
    if (!res.ok) return res;

    await logActivity({
      actorId: actor.id,
      action:
        parsed.data.decision === "APPROVE"
          ? "GRADE_CHANGE_APPROVED"
          : "GRADE_CHANGE_REJECTED",
      entityType: "GradeChange",
      entityId: parsed.data.gradeChangeId,
    });

    revalidateGrades();
    return res;
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to review grade change." };
  }
}
