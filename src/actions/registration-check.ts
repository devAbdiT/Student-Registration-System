"use server";

import { z } from "zod";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import {
  checkRegistrationEligibility,
  type EligibilityCheckResult,
} from "@/lib/services/registration-rules";

const checkSelectionSchema = z.object({
  offeringIds: z
    .array(z.string().trim().min(1))
    .min(1, "Select at least one course offering.")
    .max(20),
});

export type CheckSelectionResult =
  | { ok: true; data: EligibilityCheckResult }
  | { ok: false; error: string };

export async function checkSelectionEligibilityAction(input: {
  offeringIds: string[];
}): Promise<CheckSelectionResult> {
  try {
    const user = await requireRole("STUDENT");
    const parsed = checkSelectionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid course selection.",
      };
    }

    const data = await checkRegistrationEligibility({
      userId: user.id,
      offeringIds: parsed.data.offeringIds,
    });

    return { ok: true, data };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to check eligibility right now." };
  }
}
