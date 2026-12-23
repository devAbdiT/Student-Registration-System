"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/services/notifications";

const reviewStandingSchema = z.object({
  recordId: z.string().trim().min(1),
  finalStanding: z.enum(["GOOD_STANDING", "WARNING", "PROBATION", "DISMISSAL"]),
  notes: z.string().trim().max(500).optional(),
  createHold: z.boolean().default(false),
});

export async function reviewStandingRecordAction(input: {
  recordId: string;
  finalStanding: "GOOD_STANDING" | "WARNING" | "PROBATION" | "DISMISSAL";
  notes?: string;
  createHold?: boolean;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = reviewStandingSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid standing review input." };
    }

    const existing = await prisma.academicStandingRecord.findUnique({
      where: { id: parsed.data.recordId },
      select: {
        id: true,
        studentId: true,
        autoHoldCreated: true,
        student: { select: { userId: true } },
        semester: { select: { name: true } },
      },
    });
    if (!existing) {
      return { ok: false, error: "Standing record not found." };
    }

    await prisma.$transaction(async (tx) => {
      let holdId: string | undefined;
      let autoHoldCreated = existing.autoHoldCreated;

      if (
        parsed.data.createHold &&
        !existing.autoHoldCreated &&
        (parsed.data.finalStanding === "PROBATION" ||
          parsed.data.finalStanding === "DISMISSAL")
      ) {
        const hold = await tx.academicHold.create({
          data: {
            studentId: existing.studentId,
            placedById: actor.id,
            type: "ACADEMIC",
            reason: `Academic standing: ${parsed.data.finalStanding} (${existing.semester.name}).`,
            isBlocking: parsed.data.finalStanding === "DISMISSAL",
            isActive: true,
          },
          select: { id: true },
        });
        holdId = hold.id;
        autoHoldCreated = true;
      }

      await tx.academicStandingRecord.update({
        where: { id: existing.id },
        data: {
          finalStanding: parsed.data.finalStanding,
          reviewedById: actor.id,
          reviewedAt: new Date(),
          notes: parsed.data.notes || null,
          autoHoldCreated,
          ...(holdId ? { holdId } : {}),
        },
      });
    });

    await createNotification({
      userId: existing.student.userId,
      title: "Academic Standing Reviewed",
      message: `Your academic standing for ${existing.semester.name} has been finalized as ${parsed.data.finalStanding}.`,
      link: "/dashboard/student/degree-audit",
    });

    await logActivity({
      actorId: actor.id,
      action: "STANDING_REVIEWED",
      entityType: "AcademicStandingRecord",
      entityId: existing.id,
      metadata: {
        finalStanding: parsed.data.finalStanding,
        createHold: parsed.data.createHold,
      },
    });

    revalidatePath("/dashboard/admin/academic-standing");
    return {
      ok: true,
      message: `Standing finalized as ${parsed.data.finalStanding}.`,
    };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to review academic standing." };
  }
}
