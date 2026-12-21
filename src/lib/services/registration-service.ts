import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { checkRegistrationEligibility } from "@/lib/services/registration-rules";
import { getRegistrationWindowStatus } from "@/lib/services/registration-window";

export interface ConfirmRegistrationItemResult {
  offeringId: string;
  courseLabel: string;
  outcome: "REGISTERED" | "PENDING" | "WAITLISTED" | "SKIPPED";
  waitlistPosition?: number;
  message: string;
}

export interface ConfirmRegistrationResult {
  ok: boolean;
  items: ConfirmRegistrationItemResult[];
  errors: string[];
}

interface LockedOfferingRow {
  id: string;
  capacity: number;
  enrolledCount: number;
  isOpen: boolean;
  semesterId: string;
}

/**
 * Promotes the first eligible WAITING student on an offering's waitlist when
 * a seat is freed. Must be called inside a transaction holding a FOR UPDATE
 * lock on the CourseOffering row.
 */
export async function promoteNextWaitlistedStudentTx(
  tx: Prisma.TransactionClient,
  offeringId: string
): Promise<{ promotedUserId: string; studentId: string } | null> {
  const waitingEntries = await tx.waitlistEntry.findMany({
    where: { offeringId, status: "WAITING" },
    orderBy: { position: "asc" },
    select: {
      id: true,
      studentId: true,
      student: {
        select: {
          userId: true,
          user: { select: { status: true } },
          academicHolds: {
            where: { isActive: true, isBlocking: true },
            select: { id: true },
          },
        },
      },
    },
  });

  const offering = await tx.courseOffering.findUnique({
    where: { id: offeringId },
    select: {
      id: true,
      section: true,
      capacity: true,
      enrolledCount: true,
      course: { select: { code: true } },
    },
  });

  if (!offering) return null;

  for (const entry of waitingEntries) {
    // Skip students who are no longer active or have an active hold
    if (
      entry.student.user.status !== "ACTIVE" ||
      entry.student.academicHolds.length > 0
    ) {
      continue;
    }

    await tx.waitlistEntry.update({
      where: { id: entry.id },
      data: { status: "PROMOTED" },
    });

    await tx.registration.update({
      where: {
        studentId_offeringId: {
          studentId: entry.studentId,
          offeringId,
        },
      },
      data: {
        status: "REGISTERED",
        registeredAt: new Date(),
      },
    });

    await tx.courseOffering.update({
      where: { id: offeringId },
      data: { enrolledCount: { increment: 1 } },
    });

    await tx.notification.create({
      data: {
        userId: entry.student.userId,
        title: "Seat Available — Enrolled from Waitlist",
        message: `You have been promoted from the waitlist and registered for ${offering.course.code} Section ${offering.section}.`,
        link: "/dashboard/student/courses",
      },
    });

    return {
      promotedUserId: entry.student.userId,
      studentId: entry.studentId,
    };
  }

  return null;
}

/**
 * Re-runs all registration rules on the server, then saves each offering inside
 * a transaction with row-level FOR UPDATE locking on CourseOffering so two
 * simultaneous requests for the last seat yield only one REGISTERED enrollment.
 *
 * Pending requests (when advisor approval is enabled) do NOT hold a seat.
 */
export async function confirmStudentRegistration(params: {
  userId: string;
  offeringIds: string[];
}): Promise<ConfirmRegistrationResult> {
  // Sort IDs deterministically to prevent deadlocks across concurrent transactions
  const uniqueOfferingIds = Array.from(
    new Set(params.offeringIds.filter(Boolean))
  ).sort();

  if (uniqueOfferingIds.length === 0) {
    return {
      ok: false,
      items: [],
      errors: ["Select at least one course offering to confirm."],
    };
  }

  // Re-run all eligibility rules on the server
  const [eligibility, windowStatus] = await Promise.all([
    checkRegistrationEligibility({
      userId: params.userId,
      offeringIds: uniqueOfferingIds,
    }),
    getRegistrationWindowStatus(),
  ]);

  const allowWaitlist = windowStatus.policy?.allowWaitlist ?? true;
  const requireAdvisorApproval =
    windowStatus.policy?.requireAdvisorApproval ?? false;

  // Full offerings (NO_SEATS) may proceed to waitlist if allowWaitlist is enabled
  const blockingFailures = eligibility.failures.filter(
    (f) => !(f.code === "NO_SEATS" && allowWaitlist)
  );

  if (blockingFailures.length > 0 || !windowStatus.semester) {
    return {
      ok: false,
      items: [],
      errors:
        blockingFailures.length > 0
          ? blockingFailures.map((f) => f.message)
          : ["No active semester is configured."],
    };
  }

  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: params.userId },
    select: { id: true },
  });

  if (!studentProfile) {
    return {
      ok: false,
      items: [],
      errors: ["No student profile is linked to your account."],
    };
  }

  const semesterId = windowStatus.semester.id;

  try {
    const items = await prisma.$transaction(async (tx) => {
      const results: ConfirmRegistrationItemResult[] = [];

      for (const offeringId of uniqueOfferingIds) {
        // Row-level lock serializes concurrent requests for the same offering
        const lockedRows = await tx.$queryRaw<LockedOfferingRow[]>`
          SELECT id, capacity, "enrolledCount", "isOpen", "semesterId"
          FROM "CourseOffering"
          WHERE id = ${offeringId}
          FOR UPDATE
        `;
        const locked = lockedRows[0];

        if (!locked || !locked.isOpen || locked.semesterId !== semesterId) {
          results.push({
            offeringId,
            courseLabel: offeringId,
            outcome: "SKIPPED",
            message: "Offering is no longer open for registration.",
          });
          continue;
        }

        const offeringInfo = await tx.courseOffering.findUnique({
          where: { id: offeringId },
          select: {
            section: true,
            course: { select: { code: true } },
            _count: {
              select: {
                registrations: { where: { status: "REGISTERED" } },
              },
            },
          },
        });

        const courseLabel = offeringInfo
          ? `${offeringInfo.course.code} Sec ${offeringInfo.section}`
          : offeringId;

        // Idempotent duplicate protection inside the lock
        const existing = await tx.registration.findUnique({
          where: {
            studentId_offeringId: {
              studentId: studentProfile.id,
              offeringId,
            },
          },
          select: { id: true, status: true },
        });

        if (
          existing &&
          (existing.status === "REGISTERED" ||
            existing.status === "PENDING" ||
            existing.status === "WAITLISTED")
        ) {
          results.push({
            offeringId,
            courseLabel,
            outcome: "SKIPPED",
            message: `${courseLabel} already has status ${existing.status}.`,
          });
          continue;
        }

        if (requireAdvisorApproval) {
          // Pending requests do NOT hold a seat (docs/registration-policy.md)
          await tx.registration.upsert({
            where: {
              studentId_offeringId: {
                studentId: studentProfile.id,
                offeringId,
              },
            },
            update: {
              status: "PENDING",
              rejectionReason: null,
              droppedAt: null,
            },
            create: {
              studentId: studentProfile.id,
              offeringId,
              semesterId,
              status: "PENDING",
            },
          });

          results.push({
            offeringId,
            courseLabel,
            outcome: "PENDING",
            message: `${courseLabel} submitted for advisor approval (does not hold a seat until approved).`,
          });
          continue;
        }

        const actualRegistered = Math.max(
          locked.enrolledCount,
          offeringInfo?._count.registrations ?? 0
        );

        if (actualRegistered < locked.capacity) {
          await tx.registration.upsert({
            where: {
              studentId_offeringId: {
                studentId: studentProfile.id,
                offeringId,
              },
            },
            update: {
              status: "REGISTERED",
              registeredAt: new Date(),
              rejectionReason: null,
              droppedAt: null,
            },
            create: {
              studentId: studentProfile.id,
              offeringId,
              semesterId,
              status: "REGISTERED",
              registeredAt: new Date(),
            },
          });

          await tx.courseOffering.update({
            where: { id: offeringId },
            data: { enrolledCount: actualRegistered + 1 },
          });

          results.push({
            offeringId,
            courseLabel,
            outcome: "REGISTERED",
            message: `Registered for ${courseLabel}.`,
          });
        } else if (allowWaitlist) {
          const maxEntry = await tx.waitlistEntry.aggregate({
            where: { offeringId },
            _max: { position: true },
          });
          const nextPosition = (maxEntry._max.position ?? 0) + 1;

          await tx.waitlistEntry.upsert({
            where: {
              studentId_offeringId: {
                studentId: studentProfile.id,
                offeringId,
              },
            },
            update: {
              status: "WAITING",
              position: nextPosition,
            },
            create: {
              studentId: studentProfile.id,
              offeringId,
              position: nextPosition,
              status: "WAITING",
            },
          });

          await tx.registration.upsert({
            where: {
              studentId_offeringId: {
                studentId: studentProfile.id,
                offeringId,
              },
            },
            update: {
              status: "WAITLISTED",
              rejectionReason: null,
            },
            create: {
              studentId: studentProfile.id,
              offeringId,
              semesterId,
              status: "WAITLISTED",
            },
          });

          results.push({
            offeringId,
            courseLabel,
            outcome: "WAITLISTED",
            waitlistPosition: nextPosition,
            message: `${courseLabel} is full. Added to waitlist at position #${nextPosition}.`,
          });
        } else {
          results.push({
            offeringId,
            courseLabel,
            outcome: "SKIPPED",
            message: `${courseLabel} is full and waitlisting is disabled.`,
          });
        }
      }

      return results;
    });

    return { ok: true, items, errors: [] };
  } catch (error) {
    // Handle concurrent unique constraint race gracefully
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        items: [],
        errors: ["A duplicate registration request was detected and ignored."],
      };
    }
    throw error;
  }
}
