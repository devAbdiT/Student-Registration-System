import type { ApprovalDecision, ApprovalStage } from "@/generated/prisma/client";
import { AuthorizationError, requireOwnAdvisee } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/session";
import { checkRegistrationEligibility } from "@/lib/services/registration-rules";
import { promoteNextWaitlistedStudentTx } from "@/lib/services/registration-service";

export interface ReviewAddDropResult {
  ok: boolean;
  message?: string;
  error?: string;
}

class AddDropDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AddDropDomainError";
  }
}

async function assertCanReviewAsHead(
  actor: AuthenticatedUser,
  departmentId: string
): Promise<void> {
  if (actor.role === "ADMIN" || actor.role === "REGISTRAR") {
    return;
  }

  if (actor.role !== "INSTRUCTOR") {
    throw new AuthorizationError(
      "FORBIDDEN",
      "Only the department head may perform final approval."
    );
  }

  const headAssignment = await prisma.departmentHeadAssignment.findFirst({
    where: {
      departmentId,
      isActive: true,
      instructor: { userId: actor.id },
    },
    select: { id: true },
  });

  if (!headAssignment) {
    throw new AuthorizationError(
      "FORBIDDEN",
      "You are not the active department head for this student's department."
    );
  }
}

/**
 * Processes either Stage 1 (ADVISOR) or Stage 2 (DEPARTMENT_HEAD) review of an
 * AddDropRequest.
 *
 * - Head cannot skip the advisor (must be PENDING_HEAD).
 * - Wrong reviewers are refused with AuthorizationError.
 * - Rejections never modify Registration.
 * - Final approval re-checks rules and mutates Registration + capacity inside
 *   a single locked transaction.
 */
export async function reviewAddDropRequest(params: {
  actor: AuthenticatedUser;
  requestId: string;
  stage: ApprovalStage;
  decision: ApprovalDecision;
  comment?: string;
}): Promise<ReviewAddDropResult> {
  const req = await prisma.addDropRequest.findUnique({
    where: { id: params.requestId },
    select: {
      id: true,
      type: true,
      status: true,
      studentId: true,
      semesterId: true,
      offeringId: true,
      student: {
        select: {
          userId: true,
          departmentId: true,
          user: { select: { name: true } },
        },
      },
      offering: {
        select: {
          section: true,
          course: { select: { code: true, title: true } },
        },
      },
    },
  });

  if (!req) {
    return { ok: false, error: "Add/drop request not found." };
  }

  const label = `${req.offering.course.code} Sec ${req.offering.section}`;
  const trimmedComment = params.comment?.trim() || null;

  // Stage 1: Advisor
  if (params.stage === "ADVISOR") {
    if (req.status !== "PENDING_ADVISOR") {
      return {
        ok: false,
        error: `This request is currently ${req.status} and is not awaiting advisor review.`,
      };
    }

    await requireOwnAdvisee(params.actor, req.studentId);

    try {
      await prisma.$transaction(async (tx) => {
        const nextStatus =
          params.decision === "REJECTED" ? "REJECTED" : "PENDING_HEAD";
        const claimed = await tx.addDropRequest.updateMany({
          where: { id: req.id, status: "PENDING_ADVISOR" },
          data: {
            status: nextStatus,
            ...(params.decision === "REJECTED"
              ? { resolvedAt: new Date() }
              : {}),
          },
        });
        if (claimed.count === 0) {
          throw new AddDropDomainError(
            "This request is no longer awaiting advisor review."
          );
        }

        await tx.approval.create({
          data: {
            addDropRequestId: req.id,
            approverId: params.actor.id,
            stage: "ADVISOR",
            decision: params.decision,
            comment: trimmedComment,
          },
        });

        if (params.decision === "REJECTED") {
          await tx.notification.create({
            data: {
              userId: req.student.userId,
              title: `${req.type} Request Rejected by Advisor`,
              message: `Your ${req.type} request for ${label} was rejected by your advisor.${
                trimmedComment ? ` Reason: ${trimmedComment}` : ""
              }`,
              link: "/dashboard/student/add-drop",
            },
          });
        } else {
          await tx.notification.create({
            data: {
              userId: req.student.userId,
              title: `${req.type} Request Approved by Advisor`,
              message: `Your ${req.type} request for ${label} passed advisor review and is now awaiting department head approval.`,
              link: "/dashboard/student/add-drop",
            },
          });

          // Notify active department head(s)
          const heads = await tx.departmentHeadAssignment.findMany({
            where: { departmentId: req.student.departmentId, isActive: true },
            select: { instructor: { select: { userId: true } } },
          });
          for (const head of heads) {
            await tx.notification.create({
              data: {
                userId: head.instructor.userId,
                title: `${req.type} Request Awaiting Final Approval`,
                message: `${req.student.user.name}'s ${req.type} request for ${label} has been approved by the advisor.`,
                link: "/dashboard/instructor/approvals",
              },
            });
          }
        }
      });
    } catch (error) {
      if (error instanceof AddDropDomainError) {
        return { ok: false, error: error.message };
      }
      return { ok: false, error: "Unable to process advisor review." };
    }

    return {
      ok: true,
      message:
        params.decision === "APPROVED"
          ? `Approved ${req.type} request for ${label}; forwarded to department head.`
          : `Rejected ${req.type} request for ${label}. Registration was not changed.`,
    };
  }

  // Stage 2: Department Head (cannot skip advisor)
  if (req.status === "PENDING_ADVISOR") {
    return {
      ok: false,
      error: "Advisor approval is required before department head review.",
    };
  }

  if (req.status !== "PENDING_HEAD") {
    return {
      ok: false,
      error: `This request is currently ${req.status} and is not awaiting department head approval.`,
    };
  }

  await assertCanReviewAsHead(params.actor, req.student.departmentId);

  if (params.decision === "REJECTED") {
    try {
      await prisma.$transaction(async (tx) => {
        const claimed = await tx.addDropRequest.updateMany({
          where: { id: req.id, status: "PENDING_HEAD" },
          data: { status: "REJECTED", resolvedAt: new Date() },
        });
        if (claimed.count === 0) {
          throw new AddDropDomainError(
            "This request is no longer awaiting department head approval."
          );
        }
        await tx.approval.create({
          data: {
            addDropRequestId: req.id,
            approverId: params.actor.id,
            stage: "DEPARTMENT_HEAD",
            decision: "REJECTED",
            comment: trimmedComment,
          },
        });
        await tx.notification.create({
          data: {
            userId: req.student.userId,
            title: `${req.type} Request Rejected by Department Head`,
            message: `Your ${req.type} request for ${label} was rejected.${
              trimmedComment ? ` Reason: ${trimmedComment}` : ""
            }`,
            link: "/dashboard/student/add-drop",
          },
        });
      });
    } catch (error) {
      if (error instanceof AddDropDomainError) {
        return { ok: false, error: error.message };
      }
      return { ok: false, error: "Unable to reject request." };
    }

    return {
      ok: true,
      message: `Rejected ${req.type} request for ${label}. Registration was not changed.`,
    };
  }

  // Final approval: re-check registration rules BEFORE mutating
  if (req.type === "ADD") {
    const eligibility = await checkRegistrationEligibility({
      userId: req.student.userId,
      offeringIds: [req.offeringId],
    });
    const blockingFailures = eligibility.failures.filter(
      (f) => f.code !== "PERIOD_CLOSED"
    );
    if (blockingFailures.length > 0) {
      return {
        ok: false,
        error: `Cannot grant final approval: ${blockingFailures
          .map((f) => f.message)
          .join(" ")}`,
      };
    }
  }

  // Execute final approval + registration change in one locked transaction
  try {
    await prisma.$transaction(async (tx) => {
      const lockedRows = await tx.$queryRaw<
        Array<{ capacity: number; enrolledCount: number }>
      >`
        SELECT capacity, "enrolledCount"
        FROM "CourseOffering"
        WHERE id = ${req.offeringId}
        FOR UPDATE
      `;
      const locked = lockedRows[0];
      if (!locked) {
        throw new AddDropDomainError("Course offering not found.");
      }

      const claimed = await tx.addDropRequest.updateMany({
        where: { id: req.id, status: "PENDING_HEAD" },
        data: { status: "APPROVED", resolvedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new AddDropDomainError(
          "This request is no longer awaiting department head approval."
        );
      }

      if (req.type === "ADD") {
        const actualRegistered = await tx.registration.count({
          where: { offeringId: req.offeringId, status: "REGISTERED" },
        });
        const currentCount = Math.max(locked.enrolledCount, actualRegistered);

        if (currentCount >= locked.capacity) {
          throw new AddDropDomainError(
            `${label} is now full (${currentCount}/${locked.capacity} seats taken). Cannot approve this ADD request.`
          );
        }

        await tx.registration.upsert({
          where: {
            studentId_offeringId: {
              studentId: req.studentId,
              offeringId: req.offeringId,
            },
          },
          update: {
            status: "REGISTERED",
            registeredAt: new Date(),
            droppedAt: null,
            rejectionReason: null,
          },
          create: {
            studentId: req.studentId,
            offeringId: req.offeringId,
            semesterId: req.semesterId,
            status: "REGISTERED",
            registeredAt: new Date(),
          },
        });

        await tx.courseOffering.update({
          where: { id: req.offeringId },
          data: { enrolledCount: currentCount + 1 },
        });
      } else {
        // DROP
        const existing = await tx.registration.findUnique({
          where: {
            studentId_offeringId: {
              studentId: req.studentId,
              offeringId: req.offeringId,
            },
          },
          select: { id: true, status: true },
        });

        if (!existing || existing.status !== "REGISTERED") {
          throw new AddDropDomainError(
            `Student is no longer registered in ${label}, so this DROP request cannot be approved.`
          );
        }

        await tx.registration.update({
          where: { id: existing.id },
          data: { status: "DROPPED", droppedAt: new Date() },
        });

        await tx.courseOffering.update({
          where: { id: req.offeringId },
          data: { enrolledCount: Math.max(0, locked.enrolledCount - 1) },
        });

        // Promote first eligible waitlisted student into the freed seat
        await promoteNextWaitlistedStudentTx(tx, req.offeringId);
      }

      await tx.approval.create({
        data: {
          addDropRequestId: req.id,
          approverId: params.actor.id,
          stage: "DEPARTMENT_HEAD",
          decision: "APPROVED",
          comment: trimmedComment,
        },
      });

      await tx.notification.create({
        data: {
          userId: req.student.userId,
          title: `${req.type} Request Approved`,
          message: `Your ${req.type} request for ${label} received final approval and your registration has been updated.`,
          link: "/dashboard/student/history",
        },
      });
    });

    return {
      ok: true,
      message: `Final approval complete for ${req.type} ${label}. Registration updated.`,
    };
  } catch (error) {
    if (error instanceof AddDropDomainError) {
      return { ok: false, error: error.message };
    }
    return {
      ok: false,
      error: "Unable to complete final approval.",
    };
  }
}

/**
 * Loads the pending add/drop approval queue scoped strictly to the actor's
 * role, advisees, and headed department(s).
 */
export async function getAddDropApprovalQueue(actor: AuthenticatedUser) {
  const isStaffAdmin = actor.role === "ADMIN" || actor.role === "REGISTRAR";

  const instructor = isStaffAdmin
    ? null
    : await prisma.instructorProfile.findUnique({
        where: { userId: actor.id },
        select: {
          id: true,
          advisorAssignments: {
            where: { isActive: true },
            select: { studentId: true },
          },
          departmentHeadAssignments: {
            where: { isActive: true },
            select: { departmentId: true },
          },
        },
      });

  const adviseeIds =
    instructor?.advisorAssignments.map((a) => a.studentId) ?? [];
  const headedDeptIds =
    instructor?.departmentHeadAssignments.map((d) => d.departmentId) ?? [];

  const [advisorQueue, headQueue] = await Promise.all([
    isStaffAdmin || adviseeIds.length > 0
      ? prisma.addDropRequest.findMany({
          where: {
            status: "PENDING_ADVISOR",
            ...(isStaffAdmin ? {} : { studentId: { in: adviseeIds } }),
          },
          orderBy: { submittedAt: "asc" },
          select: {
            id: true,
            type: true,
            status: true,
            reason: true,
            submittedAt: true,
            student: {
              select: {
                user: { select: { name: true, institutionalId: true } },
                department: { select: { code: true } },
              },
            },
            offering: {
              select: {
                section: true,
                course: { select: { code: true, title: true } },
              },
            },
          },
        })
      : [],
    isStaffAdmin || headedDeptIds.length > 0
      ? prisma.addDropRequest.findMany({
          where: {
            status: "PENDING_HEAD",
            ...(isStaffAdmin
              ? {}
              : { student: { departmentId: { in: headedDeptIds } } }),
          },
          orderBy: { submittedAt: "asc" },
          select: {
            id: true,
            type: true,
            status: true,
            reason: true,
            submittedAt: true,
            student: {
              select: {
                user: { select: { name: true, institutionalId: true } },
                department: { select: { code: true } },
              },
            },
            offering: {
              select: {
                section: true,
                course: { select: { code: true, title: true } },
              },
            },
            approvals: {
              where: { stage: "ADVISOR" },
              select: {
                comment: true,
                decidedAt: true,
                approver: { select: { name: true } },
              },
            },
          },
        })
      : [],
  ]);

  return { advisorQueue, headQueue };
}
