"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  canSubmitAppeal,
  computeTranscriptContentHash,
  generateTranscriptSerial,
  resolveGradeAppealTransition,
} from "@/lib/services/assessments-core";
import { getStudentPublishedGrades } from "@/lib/services/student-grades";

const issueSchema = z.object({ studentProfileId: z.string().trim().min(1) });
const revokeSchema = z.object({
  serialNumber: z.string().trim().min(1),
  reason: z.string().trim().min(5).max(500),
});
const submitAppealSchema = z.object({
  gradeId: z.string().trim().min(1),
  reason: z.string().trim().min(10).max(1000),
});
const respondAppealSchema = z.object({
  appealId: z.string().trim().min(1),
  response: z.string().trim().min(5).max(1000),
});
const decideAppealSchema = z.object({
  appealId: z.string().trim().min(1),
  decision: z.enum(["APPROVE", "REJECT"]),
  comment: z.string().trim().min(5).max(1000),
});

export async function issueOfficialTranscriptAction(input: {
  studentProfileId: string;
}): Promise<{ ok: true; serialNumber: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = issueSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid student ID." };

    const profile = await prisma.studentProfile.findUnique({
      where: { id: parsed.data.studentProfileId },
      select: {
        id: true,
        userId: true,
        standingRecords: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { finalStanding: true },
        },
      },
    });
    if (!profile) return { ok: false, error: "Student profile not found." };

    const { report } = await getStudentPublishedGrades(profile.userId);
    const flatCourses = report.semesters.flatMap((sem) =>
      sem.courses.map((c) => ({
        semesterName: sem.semesterName,
        courseCode: c.courseCode,
        credits: c.credits,
        letterGrade: c.letterGrade,
        gradePoints: c.gradePoints,
      }))
    );

    const contentHash = computeTranscriptContentHash({
      studentId: profile.id,
      cgpa: report.cumulativeGpa,
      courses: flatCourses,
    });
    const standingAtIssue =
      profile.standingRecords[0]?.finalStanding ?? "GOOD_STANDING";
    const serialNumber = generateTranscriptSerial();

    await prisma.issuedTranscript.create({
      data: {
        serialNumber,
        studentId: profile.id,
        issuedById: actor.id,
        cgpaAtIssue: report.cumulativeGpa,
        standingAtIssue,
        contentHash,
        status: "VALID",
      },
    });

    await logActivity({
      actorId: actor.id,
      action: "TRANSCRIPT_ISSUED",
      entityType: "IssuedTranscript",
      entityId: serialNumber,
      metadata: { studentId: profile.id, cgpaAtIssue: report.cumulativeGpa },
    });

    return { ok: true, serialNumber };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to issue transcript." };
  }
}

export async function revokeTranscriptAction(input: {
  serialNumber: string;
  reason: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = revokeSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Reason is required." };

    const updated = await prisma.issuedTranscript.updateMany({
      where: { serialNumber: parsed.data.serialNumber, status: "VALID" },
      data: {
        status: "REVOKED",
        revokedById: actor.id,
        revokedAt: new Date(),
        revokeReason: parsed.data.reason,
      },
    });
    if (updated.count === 0) {
      return { ok: false, error: "Valid transcript not found." };
    }

    await logActivity({
      actorId: actor.id,
      action: "TRANSCRIPT_REVOKED",
      entityType: "IssuedTranscript",
      entityId: parsed.data.serialNumber,
      metadata: { reason: parsed.data.reason },
    });

    revalidatePath(`/verify/transcript/${parsed.data.serialNumber}`);
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to revoke transcript." };
  }
}

export async function submitGradeAppealAction(input: {
  gradeId: string;
  reason: string;
}): Promise<{ ok: true; appealId: string } | { ok: false; error: string }> {
  try {
    const user = await requireRole("STUDENT");
    const parsed = submitAppealSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Please provide a detailed appeal reason (10+ chars)." };
    }

    const grade = await prisma.grade.findUnique({
      where: { id: parsed.data.gradeId },
      select: {
        id: true,
        isPublished: true,
        registration: { select: { student: { select: { id: true, userId: true } } } },
        gradeSheet: { select: { publishedAt: true } },
      },
    });
    if (!grade || grade.registration.student.userId !== user.id) {
      return { ok: false, error: "Published grade not found." };
    }
    if (!grade.isPublished || !grade.gradeSheet.publishedAt) {
      return { ok: false, error: "Only published grades can be appealed." };
    }

    // Default 14-day appeal window from publish date (configurable later)
    const deadlineAt = new Date(
      grade.gradeSheet.publishedAt.getTime() + 14 * 24 * 60 * 60 * 1000
    );
    if (!canSubmitAppeal(new Date(), deadlineAt)) {
      return { ok: false, error: "The grade appeal deadline has passed." };
    }

    const appeal = await prisma.gradeAppeal.create({
      data: {
        gradeId: grade.id,
        studentId: grade.registration.student.id,
        reason: parsed.data.reason,
        deadlineAt,
        status: "SUBMITTED",
      },
      select: { id: true },
    });

    await logActivity({
      actorId: user.id,
      action: "GRADE_APPEAL_SUBMITTED",
      entityType: "GradeAppeal",
      entityId: appeal.id,
      metadata: { gradeId: grade.id },
    });

    return { ok: true, appealId: appeal.id };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to submit grade appeal." };
  }
}

export async function respondToGradeAppealAction(input: {
  appealId: string;
  response: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "REGISTRAR", "ADMIN"]);
    const parsed = respondAppealSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid response." };

    const appeal = await prisma.gradeAppeal.findUnique({
      where: { id: parsed.data.appealId },
      select: {
        id: true,
        status: true,
        grade: { select: { gradeSheet: { select: { offeringId: true } } } },
      },
    });
    if (!appeal) return { ok: false, error: "Appeal not found." };

    if (actor.role === "INSTRUCTOR") {
      const assigned = await prisma.instructorAssignment.findFirst({
        where: {
          offeringId: appeal.grade.gradeSheet.offeringId,
          instructor: { userId: actor.id },
        },
        select: { id: true },
      });
      if (!assigned) {
        return { ok: false, error: "You are not assigned to this course offering." };
      }
    }

    const transition = resolveGradeAppealTransition({
      currentStatus: appeal.status,
      action: "INSTRUCTOR_RESPOND",
    });
    if (!transition.ok) return { ok: false, error: transition.reason };

    await prisma.gradeAppeal.update({
      where: { id: appeal.id },
      data: {
        status: transition.nextStatus,
        instructorResponse: parsed.data.response,
        instructorRespondedById: actor.id,
        instructorRespondedAt: new Date(),
      },
    });

    await logActivity({
      actorId: actor.id,
      action: "GRADE_APPEAL_RESPONDED",
      entityType: "GradeAppeal",
      entityId: appeal.id,
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to respond to appeal." };
  }
}

export async function decideGradeAppealAction(input: {
  appealId: string;
  decision: "APPROVE" | "REJECT";
  comment: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["INSTRUCTOR", "REGISTRAR", "ADMIN"]);
    const parsed = decideAppealSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid decision input." };

    const appeal = await prisma.gradeAppeal.findUnique({
      where: { id: parsed.data.appealId },
      select: {
        id: true,
        status: true,
        grade: {
          select: {
            gradeSheet: {
              select: {
                offering: { select: { course: { select: { departmentId: true } } } },
              },
            },
          },
        },
      },
    });
    if (!appeal) return { ok: false, error: "Appeal not found." };

    if (actor.role === "INSTRUCTOR") {
      const head = await prisma.departmentHeadAssignment.findFirst({
        where: {
          departmentId: appeal.grade.gradeSheet.offering.course.departmentId,
          isActive: true,
          instructor: { userId: actor.id },
        },
        select: { id: true },
      });
      if (!head) {
        return { ok: false, error: "Only the active department head may decide this appeal." };
      }
    }

    const transition = resolveGradeAppealTransition({
      currentStatus: appeal.status,
      action: parsed.data.decision === "APPROVE" ? "HEAD_APPROVE" : "HEAD_REJECT",
    });
    if (!transition.ok) return { ok: false, error: transition.reason };

    await prisma.gradeAppeal.update({
      where: { id: appeal.id },
      data: {
        status: transition.nextStatus,
        headDecisionComment: parsed.data.comment,
        headDecidedById: actor.id,
        headDecidedAt: new Date(),
      },
    });

    await logActivity({
      actorId: actor.id,
      action: `GRADE_APPEAL_${transition.nextStatus}`,
      entityType: "GradeAppeal",
      entityId: appeal.id,
    });

    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to decide grade appeal." };
  }
}
