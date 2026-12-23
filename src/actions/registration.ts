"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import {
  AuthorizationError,
  requireOwnAdvisee,
  requireRole,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  confirmStudentRegistration,
  type ConfirmRegistrationItemResult,
} from "@/lib/services/registration-service";

const confirmSchema = z.object({
  offeringIds: z
    .array(z.string().trim().min(1))
    .min(1, "Select at least one course offering.")
    .max(20),
});

const reviewPendingSchema = z
  .object({
    registrationId: z.string().trim().min(1),
    decision: z.enum(["APPROVE", "REJECT"]),
    reason: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === "REJECT" && !data.reason?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "A rejection reason is required.",
      });
    }
  });

export type ConfirmRegistrationActionResult =
  | { ok: true; items: ConfirmRegistrationItemResult[] }
  | { ok: false; errors: string[] };

export async function confirmRegistrationAction(input: {
  offeringIds: string[];
}): Promise<ConfirmRegistrationActionResult> {
  try {
    const user = await requireRole("STUDENT");
    const limit = await checkSharedRateLimit({
      key: `confirm-reg:${user.id}`,
      limit: 10,
      windowMs: 60_000,
    });
    if (!limit.allowed) {
      return {
        ok: false,
        errors: [
          `Too many registration attempts. Please wait ${limit.retryAfterSeconds} seconds.`,
        ],
      };
    }
    const parsed = confirmSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        errors: [parsed.error.issues[0]?.message || "Invalid selection."],
      };
    }

    const result = await confirmStudentRegistration({
      userId: user.id,
      offeringIds: parsed.data.offeringIds,
    });

    if (result.ok) {
      await logActivity({
        actorId: user.id,
        action: "REGISTRATION_CONFIRMED",
        entityType: "Registration",
        metadata: {
          outcomes: result.items.map((i) => ({
            offeringId: i.offeringId,
            outcome: i.outcome,
          })),
        },
      });
      revalidatePath("/dashboard/student/courses");
      revalidatePath("/dashboard/student");
    }

    return result.ok
      ? { ok: true, items: result.items }
      : { ok: false, errors: result.errors };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, errors: [error.message] };
    }
    return {
      ok: false,
      errors: ["Unable to save registration. Please try again."],
    };
  }
}

class RegistrationDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RegistrationDomainError";
  }
}

export async function reviewPendingRegistrationAction(input: {
  registrationId: string;
  decision: "APPROVE" | "REJECT";
  reason?: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
    const parsed = reviewPendingSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid review input.",
      };
    }

    const reg = await prisma.registration.findUnique({
      where: { id: parsed.data.registrationId },
      select: {
        id: true,
        status: true,
        studentId: true,
        offeringId: true,
        semesterId: true,
        offering: {
          select: {
            section: true,
            course: { select: { code: true } },
            semester: {
              select: {
                registrationPolicy: { select: { allowWaitlist: true } },
              },
            },
          },
        },
      },
    });

    if (!reg || reg.status !== "PENDING") {
      return { ok: false, error: "Pending registration not found." };
    }

    await requireOwnAdvisee(actor, reg.studentId);

    if (parsed.data.decision === "REJECT") {
      const updated = await prisma.registration.updateMany({
        where: { id: reg.id, status: "PENDING" },
        data: {
          status: "REJECTED",
          rejectionReason: parsed.data.reason!.trim(),
        },
      });
      if (updated.count === 0) {
        return {
          ok: false,
          error: "This registration is no longer pending review.",
        };
      }

      await logActivity({
        actorId: actor.id,
        action: "REGISTRATION_REJECTED",
        entityType: "Registration",
        entityId: reg.id,
        metadata: { reason: parsed.data.reason!.trim() },
      });

      return {
        ok: true,
        message: `Rejected ${reg.offering.course.code} Sec ${reg.offering.section}.`,
      };
    }

    const outcomeMessage = await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{ capacity: number; enrolledCount: number }>
      >`
        SELECT capacity, "enrolledCount"
        FROM "CourseOffering"
        WHERE id = ${reg.offeringId}
        FOR UPDATE
      `;
      const locked = lockedRows[0];
      if (!locked) {
        throw new RegistrationDomainError("Offering not found.");
      }

      const claimed = await tx.registration.updateMany({
        where: { id: reg.id, status: "PENDING" },
        data: { status: "PENDING" },
      });
      if (claimed.count === 0) {
        throw new RegistrationDomainError(
          "This registration is no longer pending review."
        );
      }

      const actualRegistered = await tx.registration.count({
        where: { offeringId: reg.offeringId, status: "REGISTERED" },
      });
      const currentCount = Math.max(locked.enrolledCount, actualRegistered);

      if (currentCount < locked.capacity) {
        await tx.registration.update({
          where: { id: reg.id },
          data: { status: "REGISTERED", registeredAt: new Date() },
        });
        await tx.courseOffering.update({
          where: { id: reg.offeringId },
          data: { enrolledCount: currentCount + 1 },
        });
        return `Approved and registered for ${reg.offering.course.code} Sec ${reg.offering.section}.`;
      }

      const allowWaitlist =
        reg.offering.semester.registrationPolicy?.allowWaitlist ?? true;
      if (!allowWaitlist) {
        throw new RegistrationDomainError(
          "Offering is now full and waitlisting is disabled."
        );
      }

      const maxEntry = await tx.waitlistEntry.aggregate({
        where: { offeringId: reg.offeringId },
        _max: { position: true },
      });
      const nextPosition = (maxEntry._max.position ?? 0) + 1;

      await tx.waitlistEntry.upsert({
        where: {
          studentId_offeringId: {
            studentId: reg.studentId,
            offeringId: reg.offeringId,
          },
        },
        update: { status: "WAITING", position: nextPosition },
        create: {
          studentId: reg.studentId,
          offeringId: reg.offeringId,
          position: nextPosition,
          status: "WAITING",
        },
      });
      await tx.registration.update({
        where: { id: reg.id },
        data: { status: "WAITLISTED" },
      });
      return `Offering is full; moved student to waitlist #${nextPosition}.`;
    });

    await logActivity({
      actorId: actor.id,
      action: "REGISTRATION_APPROVED",
      entityType: "Registration",
      entityId: reg.id,
      metadata: { message: outcomeMessage },
    });

    return { ok: true, message: outcomeMessage };
  } catch (error) {
    if (error instanceof AuthorizationError || error instanceof RegistrationDomainError) {
      return { ok: false, error: error.message };
    }
    return {
      ok: false,
      error: "Unable to review registration.",
    };
  }
}
