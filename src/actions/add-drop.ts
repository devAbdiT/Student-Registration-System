"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity-log";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { submitAddDropRequest } from "@/lib/services/add-drop";
import {
  createAddDropRequestSchema,
  type CreateAddDropRequestInput,
} from "@/lib/validations/add-drop";

export type AddDropActionResult =
  | { ok: true; message: string }
  | { ok: false; errors: string[] };

export async function submitAddDropRequestAction(
  input: CreateAddDropRequestInput
): Promise<AddDropActionResult> {
  try {
    const user = await requireRole("STUDENT");
    const limit = await checkSharedRateLimit({
      key: `add-drop:${user.id}`,
      limit: 10,
      windowMs: 60_000,
    });
    if (!limit.allowed) {
      return {
        ok: false,
        errors: [
          `Too many add/drop requests. Please wait ${limit.retryAfterSeconds} seconds.`,
        ],
      };
    }
    const parsed = createAddDropRequestSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        errors: [parsed.error.issues[0]?.message || "Invalid add/drop request."],
      };
    }

    const result = await submitAddDropRequest({
      userId: user.id,
      offeringId: parsed.data.offeringId,
      type: parsed.data.type,
      reason: parsed.data.reason,
    });

    if (!result.ok) {
      return { ok: false, errors: result.errors };
    }

    await logActivity({
      actorId: user.id,
      action: "ADD_DROP_REQUESTED",
      entityType: "AddDropRequest",
      entityId: result.requestId ?? null,
      metadata: {
        type: parsed.data.type,
        offeringId: parsed.data.offeringId,
      },
    });

    revalidatePath("/dashboard/student/add-drop");
    revalidatePath("/dashboard/notifications");
    return {
      ok: true,
      message: result.message || "Add/drop request submitted.",
    };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, errors: [error.message] };
    }
    return { ok: false, errors: ["Unable to submit request."] };
  }
}
