import type { DayOfWeek } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { parseTimeToMinutes } from "@/lib/validations/offerings";

export function timeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = parseTimeToMinutes(startA);
  const a2 = parseTimeToMinutes(endA);
  const b1 = parseTimeToMinutes(startB);
  const b2 = parseTimeToMinutes(endB);
  if (a1 < 0 || a2 < 0 || b1 < 0 || b2 < 0) return false;
  return a1 < b2 && b1 < a2;
}

/**
 * Checks for room and instructor schedule clashes in the same semester and day.
 * Returns human-readable warning messages (does not block saving).
 */
export async function findScheduleClashesForSlot(params: {
  offeringId: string;
  semesterId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  room: string;
}): Promise<string[]> {
  const warnings: string[] = [];

  const offering = await prisma.courseOffering.findUnique({
    where: { id: params.offeringId },
    select: {
      instructorAssignments: {
        select: { instructorId: true },
      },
    },
  });

  const instructorIds =
    offering?.instructorAssignments.map((a) => a.instructorId) ?? [];

  const candidateSlots = await prisma.scheduleSlot.findMany({
    where: {
      dayOfWeek: params.dayOfWeek,
      offeringId: { not: params.offeringId },
      offering: { semesterId: params.semesterId },
    },
    select: {
      startTime: true,
      endTime: true,
      room: true,
      offering: {
        select: {
          section: true,
          course: { select: { code: true } },
          instructorAssignments: {
            select: {
              instructorId: true,
              instructor: {
                select: {
                  user: { select: { name: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const normalizedRoom = params.room.trim().toLowerCase();

  for (const existing of candidateSlots) {
    if (
      !timeRangesOverlap(
        params.startTime,
        params.endTime,
        existing.startTime,
        existing.endTime
      )
    ) {
      continue;
    }

    const existingLabel = `${existing.offering.course.code} Sec ${existing.offering.section} (${existing.startTime}-${existing.endTime})`;

    if (existing.room.trim().toLowerCase() === normalizedRoom) {
      warnings.push(
        `Room clash: ${params.room} is already used on ${params.dayOfWeek} by ${existingLabel}.`
      );
    }

    if (instructorIds.length > 0) {
      for (const assignment of existing.offering.instructorAssignments) {
        if (instructorIds.includes(assignment.instructorId)) {
          warnings.push(
            `Instructor clash: ${assignment.instructor.user.name} is already teaching ${existingLabel} on ${params.dayOfWeek}.`
          );
        }
      }
    }
  }

  return warnings;
}

/**
 * Checks whether assigning an instructor to an offering creates any schedule
 * clashes with the instructor's existing offerings in the same semester.
 */
export async function findInstructorAssignmentClashes(params: {
  offeringId: string;
  instructorId: string;
}): Promise<string[]> {
  const warnings: string[] = [];

  const targetOffering = await prisma.courseOffering.findUnique({
    where: { id: params.offeringId },
    select: {
      semesterId: true,
      scheduleSlots: {
        select: { dayOfWeek: true, startTime: true, endTime: true },
      },
    },
  });

  if (!targetOffering || targetOffering.scheduleSlots.length === 0) {
    return warnings;
  }

  const otherSlots = await prisma.scheduleSlot.findMany({
    where: {
      offeringId: { not: params.offeringId },
      offering: {
        semesterId: targetOffering.semesterId,
        instructorAssignments: {
          some: { instructorId: params.instructorId },
        },
      },
    },
    select: {
      dayOfWeek: true,
      startTime: true,
      endTime: true,
      offering: {
        select: {
          section: true,
          course: { select: { code: true } },
        },
      },
    },
  });

  for (const targetSlot of targetOffering.scheduleSlots) {
    for (const existing of otherSlots) {
      if (targetSlot.dayOfWeek !== existing.dayOfWeek) continue;
      if (
        timeRangesOverlap(
          targetSlot.startTime,
          targetSlot.endTime,
          existing.startTime,
          existing.endTime
        )
      ) {
        warnings.push(
          `Instructor clash on ${targetSlot.dayOfWeek}: overlaps with ${existing.offering.course.code} Sec ${existing.offering.section} (${existing.startTime}-${existing.endTime}).`
        );
      }
    }
  }

  return warnings;
}

/**
 * Loads full offering details for the admin management view.
 */
export async function getOfferingsForAdmin() {
  return prisma.courseOffering.findMany({
    orderBy: [
      { semester: { isActive: "desc" } },
      { semester: { startDate: "desc" } },
      { course: { code: "asc" } },
      { section: "asc" },
    ],
    select: {
      id: true,
      section: true,
      capacity: true,
      enrolledCount: true,
      isOpen: true,
      course: { select: { id: true, code: true, title: true, credits: true } },
      semester: { select: { id: true, name: true, isActive: true } },
      scheduleSlots: {
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        select: {
          id: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          room: true,
          slotType: true,
        },
      },
      instructorAssignments: {
        orderBy: { isPrimary: "desc" },
        select: {
          id: true,
          instructorId: true,
          isPrimary: true,
          instructor: {
            select: {
              id: true,
              user: { select: { name: true, email: true } },
            },
          },
        },
      },
      _count: {
        select: {
          registrations: { where: { status: "REGISTERED" } },
        },
      },
    },
  });
}

/**
 * Loads ONLY offerings assigned to the given instructor's user account.
 */
export async function getOfferingsForInstructor(userId: string) {
  return prisma.courseOffering.findMany({
    where: {
      instructorAssignments: {
        some: {
          instructor: { userId },
        },
      },
    },
    orderBy: [
      { semester: { isActive: "desc" } },
      { semester: { startDate: "desc" } },
      { course: { code: "asc" } },
      { section: "asc" },
    ],
    select: {
      id: true,
      section: true,
      capacity: true,
      enrolledCount: true,
      isOpen: true,
      course: { select: { code: true, title: true, credits: true } },
      semester: { select: { name: true, isActive: true } },
      scheduleSlots: {
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        select: {
          id: true,
          dayOfWeek: true,
          startTime: true,
          endTime: true,
          room: true,
          slotType: true,
        },
      },
      _count: {
        select: {
          registrations: { where: { status: "REGISTERED" } },
        },
      },
    },
  });
}
