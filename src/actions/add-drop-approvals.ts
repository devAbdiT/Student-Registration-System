"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { reviewAddDropRequest } from "@/lib/services/add-drop-approvals";

const reviewSchema = z
  .object({
    requestId: z.string().trim().min(1),
    stage: z.enum(["ADVISOR", "DEPARTMENT_HEAD"]),
    decision: z.enum(["APPROVED", "REJECTED"]),
    comment: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECTED" && !data.comment?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["comment"],
        message: "Please provide a comment when rejecting a request.",
      });
    }
  });

export async function reviewAddDropAction(input: {
  requestId: string;
  stage: "ADVISOR" | "DEPARTMENT_HEAD";
  decision: "APPROVED" | "REJECTED";
  comment?: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
    const parsed = reviewSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid review input.",
      };
    }

    const result = await reviewAddDropRequest({
      actor,
      requestId: parsed.data.requestId,
      stage: parsed.data.stage,
      decision: parsed.data.decision,
      comment: parsed.data.comment,
    });

    if (!result.ok) {
      return { ok: false, error: result.error || "Review failed." };
    }

    await logActivity({
      actorId: actor.id,
      action:
        parsed.data.stage === "ADVISOR"
          ? "ADD_DROP_ADVISOR_REVIEWED"
          : "ADD_DROP_HEAD_REVIEWED",
      entityType: "AddDropRequest",
      entityId: parsed.data.requestId,
      metadata: {
        decision: parsed.data.decision,
        comment: parsed.data.comment ?? null,
      },
    });

    revalidatePath("/dashboard/instructor/approvals");
    revalidatePath("/dashboard/student/add-drop");
    revalidatePath("/dashboard/student/history");
    revalidatePath("/dashboard/notifications");
    return { ok: true, message: result.message || "Review saved." };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to process review." };
  }
}
