import { AuthorizationError, requireOwnOffering } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/session";
import { getDefaultGradingScale } from "@/lib/services/grades";

async function assertCanActAsDepartmentHead(
  actor: AuthenticatedUser,
  departmentId: string
): Promise<void> {
  if (actor.role === "ADMIN" || actor.role === "REGISTRAR") {
    return;
  }
  if (actor.role !== "INSTRUCTOR") {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only the department head may review grade sheets."
    );
  }
  const assignment = await prisma.departmentHeadAssignment.findFirst({
    where: {
      departmentId,
      isActive: true,
      instructor: { userId: actor.id },
    },
    select: { id: true },
  });
  if (!assignment) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You are not the active department head for this department."
    );
  }
}

/**
 * Instructor submits a complete grade sheet, locking it from further draft edits.
 */
export async function submitGradeSheet(params: {
  actor: AuthenticatedUser;
  offeringId: string;
}): Promise<
  | { ok: true; gradeSheetId: string; message: string }
  | { ok: false; error: string }
> {
  await requireOwnOffering(params.actor, params.offeringId);

  const offering = await prisma.courseOffering.findUnique({
    where: { id: params.offeringId },
    select: {
      id: true,
      section: true,
      course: { select: { code: true } },
      gradeSheet: { select: { id: true, status: true } },
      registrations: {
        where: { status: "REGISTERED" },
        select: {
          id: true,
          grade: { select: { letterGrade: true } },
        },
      },
    },
  });

  if (!offering) {
    return { ok: false, error: "Course offering not found." };
  }

  if (offering.registrations.length === 0) {
    return {
      ok: false,
      error: "Cannot submit a grade sheet with no registered students.",
    };
  }

  if (
    offering.gradeSheet &&
    offering.gradeSheet.status !== "DRAFT" &&
    offering.gradeSheet.status !== "RETURNED"
  ) {
    return {
      ok: false,
      error: `Grade sheet is already ${offering.gradeSheet.status} and locked.`,
    };
  }

  const missingCount = offering.registrations.filter(
    (r) => !r.grade?.letterGrade?.trim()
  ).length;

  if (missingCount > 0) {
    return {
      ok: false,
      error: `Cannot submit: ${missingCount} registered student(s) are still missing a grade.`,
    };
  }

  const instructorProfile = await prisma.instructorProfile.findUnique({
    where: { userId: params.actor.id },
    select: { id: true },
  });

  const sheet = await prisma.gradeSheet.upsert({
    where: { offeringId: offering.id },
    update: {
      status: "SUBMITTED",
      submittedById: instructorProfile?.id ?? null,
      submittedAt: new Date(),
      returnReason: null,
    },
    create: {
      offeringId: offering.id,
      status: "SUBMITTED",
      submittedById: instructorProfile?.id ?? null,
      submittedAt: new Date(),
    },
    select: { id: true },
  });

  return {
    ok: true,
    gradeSheetId: sheet.id,
    message: `Submitted grade sheet for ${offering.course.code} Sec ${offering.section}. It is now locked for department head review.`,
  };
}

/**
 * Department head approves or returns a SUBMITTED grade sheet (comment required on return).
 */
export async function reviewGradeSheet(params: {
  actor: AuthenticatedUser;
  gradeSheetId: string;
  decision: "APPROVE" | "RETURN";
  comment?: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const sheet = await prisma.gradeSheet.findUnique({
    where: { id: params.gradeSheetId },
    select: {
      id: true,
      status: true,
      offering: {
        select: {
          section: true,
          course: { select: { code: true, departmentId: true } },
        },
      },
    },
  });

  if (!sheet) {
    return { ok: false, error: "Grade sheet not found." };
  }

  await assertCanActAsDepartmentHead(
    params.actor,
    sheet.offering.course.departmentId
  );

  if (sheet.status !== "SUBMITTED") {
    return {
      ok: false,
      error: `Only SUBMITTED grade sheets can be reviewed (current status: ${sheet.status}).`,
    };
  }

  const label = `${sheet.offering.course.code} Sec ${sheet.offering.section}`;

  if (params.decision === "RETURN") {
    const trimmed = params.comment?.trim();
    if (!trimmed) {
      return {
        ok: false,
        error: "A comment is required when returning a grade sheet.",
      };
    }

    await prisma.gradeSheet.update({
      where: { id: sheet.id },
      data: {
        status: "RETURNED",
        returnedAt: new Date(),
        returnReason: trimmed,
      },
    });

    return {
      ok: true,
      message: `Returned ${label} to the instructor for revision.`,
    };
  }

  await prisma.gradeSheet.update({
    where: { id: sheet.id },
    data: {
      status: "APPROVED",
      approvedById: params.actor.id,
      approvedAt: new Date(),
    },
  });

  return {
    ok: true,
    message: `Approved ${label}. It is now ready to be published.`,
  };
}

/**
 * Authorized role (REGISTRAR or ADMIN) publishes an APPROVED grade sheet,
 * making its grades visible to students.
 */
export async function publishGradeSheet(params: {
  actor: AuthenticatedUser;
  gradeSheetId: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  if (params.actor.role !== "REGISTRAR" && params.actor.role !== "ADMIN") {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only Registrar or Administrator accounts can publish grade sheets."
    );
  }

  const sheet = await prisma.gradeSheet.findUnique({
    where: { id: params.gradeSheetId },
    select: {
      id: true,
      status: true,
      offering: {
        select: { section: true, course: { select: { code: true } } },
      },
    },
  });

  if (!sheet) {
    return { ok: false, error: "Grade sheet not found." };
  }

  if (sheet.status !== "APPROVED") {
    return {
      ok: false,
      error: `Only APPROVED grade sheets can be published (current status: ${sheet.status}).`,
    };
  }

  await prisma.$transaction([
    prisma.gradeSheet.update({
      where: { id: sheet.id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
    }),
    prisma.grade.updateMany({
      where: { gradeSheetId: sheet.id },
      data: { isPublished: true },
    }),
  ]);

  return {
    ok: true,
    message: `Published grades for ${sheet.offering.course.code} Sec ${sheet.offering.section}.`,
  };
}

/**
 * Requests a correction after publishing; requires a reason and creates a
 * PENDING GradeChange record without altering the published Grade yet.
 */
export async function requestGradeChange(params: {
  actor: AuthenticatedUser;
  gradeId: string;
  newLetter: string;
  newScore?: number | null;
  reason: string;
}): Promise<
  | { ok: true; gradeChangeId: string; message: string }
  | { ok: false; error: string }
> {
  const grade = await prisma.grade.findUnique({
    where: { id: params.gradeId },
    select: {
      id: true,
      letterGrade: true,
      numericScore: true,
      isPublished: true,
      gradeSheet: { select: { status: true, offeringId: true } },
    },
  });

  if (!grade) {
    return { ok: false, error: "Grade record not found." };
  }

  await requireOwnOffering(params.actor, grade.gradeSheet.offeringId);

  if (!grade.isPublished || grade.gradeSheet.status !== "PUBLISHED") {
    return {
      ok: false,
      error:
        "Grade change requests are only for published grades. Edit draft grades directly before submitting.",
    };
  }

  const trimmedReason = params.reason.trim();
  if (trimmedReason.length < 5) {
    return {
      ok: false,
      error: "Please provide a reason (at least 5 characters).",
    };
  }

  const scale = await getDefaultGradingScale();
  const normalizedLetter = params.newLetter.trim().toUpperCase();
  const band = scale?.bands.find(
    (b) => b.letter.toUpperCase() === normalizedLetter
  );
  if (!band) {
    return {
      ok: false,
      error: `Invalid letter grade "${normalizedLetter}" for the active grading scale.`,
    };
  }

  const created = await prisma.gradeChange.create({
    data: {
      gradeId: grade.id,
      requestedById: params.actor.id,
      previousLetter: grade.letterGrade,
      previousScore: grade.numericScore,
      newLetter: band.letter,
      newScore: params.newScore ?? null,
      reason: trimmedReason,
      status: "PENDING",
    },
    select: { id: true },
  });

  return {
    ok: true,
    gradeChangeId: created.id,
    message: "Grade change request submitted for approval.",
  };
}

/**
 * Department head (or ADMIN/REGISTRAR) approves or rejects a GradeChange request.
 */
export async function reviewGradeChange(params: {
  actor: AuthenticatedUser;
  gradeChangeId: string;
  decision: "APPROVE" | "REJECT";
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const change = await prisma.gradeChange.findUnique({
    where: { id: params.gradeChangeId },
    select: {
      id: true,
      status: true,
      gradeId: true,
      newLetter: true,
      newScore: true,
      grade: {
        select: {
          gradeSheet: {
            select: {
              offering: {
                select: {
                  course: { select: { departmentId: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!change || change.status !== "PENDING") {
    return { ok: false, error: "Pending grade change request not found." };
  }

  await assertCanActAsDepartmentHead(
    params.actor,
    change.grade.gradeSheet.offering.course.departmentId
  );

  if (params.decision === "REJECT") {
    await prisma.gradeChange.update({
      where: { id: change.id },
      data: {
        status: "REJECTED",
        approvedById: params.actor.id,
        reviewedAt: new Date(),
      },
    });
    return { ok: true, message: "Grade change request rejected." };
  }

  const scale = await getDefaultGradingScale();
  const band = scale?.bands.find(
    (b) => b.letter.toUpperCase() === change.newLetter.toUpperCase()
  );
  if (!band) {
    return { ok: false, error: "Matching grading scale band not found." };
  }

  await prisma.$transaction([
    prisma.gradeChange.update({
      where: { id: change.id },
      data: {
        status: "APPROVED",
        approvedById: params.actor.id,
        reviewedAt: new Date(),
      },
    }),
    prisma.grade.update({
      where: { id: change.gradeId },
      data: {
        letterGrade: band.letter,
        numericScore: change.newScore,
        gradePoints: band.gradePoints,
      },
    }),
  ]);

  return {
    ok: true,
    message: `Grade change approved (updated to ${band.letter}).`,
  };
}

export async function getGradeSheetReviewQueue(actor: AuthenticatedUser) {
  const isCentral = actor.role === "ADMIN" || actor.role === "REGISTRAR";
  const headedDeptIds = isCentral
    ? []
    : (
        await prisma.departmentHeadAssignment.findMany({
          where: { isActive: true, instructor: { userId: actor.id } },
          select: { departmentId: true },
        })
      ).map((a) => a.departmentId);

  const canReviewDepts = isCentral || headedDeptIds.length > 0;

  const [submittedSheets, approvedSheets, pendingChanges] = await Promise.all([
    canReviewDepts
      ? prisma.gradeSheet.findMany({
          where: {
            status: "SUBMITTED",
            ...(isCentral
              ? {}
              : {
                  offering: {
                    course: { departmentId: { in: headedDeptIds } },
                  },
                }),
          },
          orderBy: { submittedAt: "asc" },
          select: {
            id: true,
            status: true,
            submittedAt: true,
            offering: {
              select: {
                section: true,
                course: {
                  select: {
                    code: true,
                    title: true,
                    department: { select: { code: true } },
                  },
                },
                semester: { select: { name: true } },
              },
            },
            submittedBy: { select: { user: { select: { name: true } } } },
            _count: { select: { grades: true } },
          },
        })
      : [],
    isCentral
      ? prisma.gradeSheet.findMany({
          where: { status: "APPROVED" },
          orderBy: { approvedAt: "asc" },
          select: {
            id: true,
            status: true,
            approvedAt: true,
            offering: {
              select: {
                section: true,
                course: {
                  select: {
                    code: true,
                    title: true,
                    department: { select: { code: true } },
                  },
                },
                semester: { select: { name: true } },
              },
            },
            approvedBy: { select: { name: true } },
            _count: { select: { grades: true } },
          },
        })
      : [],
    canReviewDepts
      ? prisma.gradeChange.findMany({
          where: {
            status: "PENDING",
            ...(isCentral
              ? {}
              : {
                  grade: {
                    gradeSheet: {
                      offering: {
                        course: { departmentId: { in: headedDeptIds } },
                      },
                    },
                  },
                }),
          },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            previousLetter: true,
            newLetter: true,
            reason: true,
            createdAt: true,
            requestedBy: { select: { name: true } },
            grade: {
              select: {
                registration: {
                  select: {
                    student: { select: { user: { select: { name: true, institutionalId: true } } } },
                    offering: {
                      select: {
                        section: true,
                        course: { select: { code: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        })
      : [],
  ]);

  return {
    submittedSheets,
    approvedSheets,
    pendingChanges,
    canPublish: isCentral,
  };
}
