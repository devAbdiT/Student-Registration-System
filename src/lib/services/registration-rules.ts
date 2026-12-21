import { prisma } from "@/lib/prisma";
import { getRegistrationWindowStatus } from "@/lib/services/registration-window";
import {
  DEFAULT_MIN_PASS_GRADE_POINTS,
  findMissingPrerequisites,
  findTimetableClashes,
  getPassedCourseIds,
  type SlotForClashCheck,
} from "@/lib/services/registration-rules-core";

export {
  DEFAULT_MIN_PASS_GRADE_POINTS,
  findMissingPrerequisites,
  findTimetableClashes,
  getPassedCourseIds,
  type GradeForPrereqCheck,
  type SlotForClashCheck,
} from "@/lib/services/registration-rules-core";

export function getMinPassGradePoints(): number {
  const raw = process.env.MIN_PASS_GRADE_POINTS;
  if (!raw) return DEFAULT_MIN_PASS_GRADE_POINTS;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_MIN_PASS_GRADE_POINTS;
}

export interface RuleFailure {
  code:
    | "INACTIVE_ACCOUNT"
    | "NO_STUDENT_PROFILE"
    | "PERIOD_CLOSED"
    | "ACTIVE_HOLD"
    | "EMPTY_SELECTION"
    | "OFFERING_UNAVAILABLE"
    | "DUPLICATE_REGISTRATION"
    | "PREREQUISITE_NOT_MET"
    | "TIMETABLE_CLASH"
    | "CREDIT_LIMIT_EXCEEDED"
    | "NO_SEATS";
  message: string;
  offeringId?: string;
}

export interface EligibilityCheckResult {
  eligible: boolean;
  existingCredits: number;
  selectedCredits: number;
  projectedTotalCredits: number;
  minCredits: number | null;
  maxCredits: number | null;
  failures: RuleFailure[];
}

/**
 * Checks every registration rule WITHOUT saving anything (saving comes in Step 6.3).
 * Collects every failed rule with a readable reason instead of stopping at the first.
 */
export async function checkRegistrationEligibility(params: {
  userId: string;
  offeringIds: string[];
  minPassGradePoints?: number;
  now?: Date;
}): Promise<EligibilityCheckResult> {
  const failures: RuleFailure[] = [];
  const minPass = params.minPassGradePoints ?? getMinPassGradePoints();
  const uniqueOfferingIds = Array.from(new Set(params.offeringIds.filter(Boolean)));

  if (uniqueOfferingIds.length === 0) {
    failures.push({
      code: "EMPTY_SELECTION",
      message: "Select at least one course offering to check eligibility.",
    });
  }

  const [user, windowStatus] = await Promise.all([
    prisma.user.findUnique({
      where: { id: params.userId },
      select: {
        status: true,
        studentProfile: {
          select: {
            id: true,
            departmentId: true,
            academicHolds: {
              where: { isActive: true, isBlocking: true },
              select: { type: true, reason: true },
            },
          },
        },
      },
    }),
    getRegistrationWindowStatus(undefined, params.now),
  ]);

  // Rule 1: Active account & student profile
  if (!user || user.status !== "ACTIVE") {
    failures.push({
      code: "INACTIVE_ACCOUNT",
      message: "Your account is not active and cannot register for courses.",
    });
  }

  const studentProfile = user?.studentProfile ?? null;
  if (!studentProfile) {
    failures.push({
      code: "NO_STUDENT_PROFILE",
      message: "No student profile is linked to your account.",
    });
  }

  // Rule 2: Open registration period (Africa/Addis_Ababa)
  if (!windowStatus.registration.isOpen) {
    failures.push({
      code: "PERIOD_CLOSED",
      message: windowStatus.registration.reason,
    });
  }

  // Rule 3: No blocking hold
  if (studentProfile && studentProfile.academicHolds.length > 0) {
    for (const hold of studentProfile.academicHolds) {
      failures.push({
        code: "ACTIVE_HOLD",
        message: `Active ${hold.type.toLowerCase()} hold: ${hold.reason}`,
      });
    }
  }

  const minCredits = windowStatus.policy?.minCredits ?? null;
  const maxCredits = windowStatus.policy?.maxCredits ?? null;

  if (!studentProfile || !windowStatus.semester || uniqueOfferingIds.length === 0) {
    return {
      eligible: false,
      existingCredits: 0,
      selectedCredits: 0,
      projectedTotalCredits: 0,
      minCredits,
      maxCredits,
      failures,
    };
  }

  const [selectedOfferings, existingRegistrations, pastGrades] =
    await Promise.all([
      prisma.courseOffering.findMany({
        where: { id: { in: uniqueOfferingIds } },
        select: {
          id: true,
          semesterId: true,
          section: true,
          capacity: true,
          enrolledCount: true,
          isOpen: true,
          course: {
            select: {
              id: true,
              code: true,
              title: true,
              credits: true,
              isActive: true,
              departmentId: true,
              prerequisites: {
                select: {
                  prerequisite: { select: { id: true, code: true } },
                },
              },
            },
          },
          scheduleSlots: {
            select: { dayOfWeek: true, startTime: true, endTime: true },
          },
          _count: {
            select: {
              registrations: { where: { status: "REGISTERED" } },
            },
          },
        },
      }),
      prisma.registration.findMany({
        where: {
          studentId: studentProfile.id,
          semesterId: windowStatus.semester.id,
          status: { in: ["REGISTERED", "PENDING"] },
        },
        select: {
          offeringId: true,
          offering: {
            select: {
              id: true,
              section: true,
              course: { select: { id: true, code: true, credits: true } },
              scheduleSlots: {
                select: { dayOfWeek: true, startTime: true, endTime: true },
              },
            },
          },
        },
      }),
      prisma.grade.findMany({
        where: {
          registration: { studentId: studentProfile.id },
        },
        select: {
          isPublished: true,
          gradePoints: true,
          gradeSheet: { select: { status: true } },
          registration: {
            select: {
              offering: { select: { courseId: true } },
            },
          },
        },
      }),
    ]);

  const passedCourseIds = getPassedCourseIds(
    pastGrades.map((g) => ({
      courseId: g.registration.offering.courseId,
      isPublished: g.isPublished,
      sheetStatus: g.gradeSheet.status,
      gradePoints: g.gradePoints,
    })),
    minPass
  );

  const existingOfferingIds = new Set(
    existingRegistrations.map((r) => r.offeringId)
  );
  const existingCourseIds = new Set(
    existingRegistrations.map((r) => r.offering.course.id)
  );
  const existingCredits = existingRegistrations.reduce(
    (sum, r) => sum + r.offering.course.credits,
    0
  );

  const allSlotsForClash: SlotForClashCheck[] = [];

  for (const reg of existingRegistrations) {
    for (const s of reg.offering.scheduleSlots) {
      allSlotsForClash.push({
        offeringId: reg.offering.id,
        label: `${reg.offering.course.code} Sec ${reg.offering.section} (already registered)`,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      });
    }
  }

  let selectedCredits = 0;

  for (const id of uniqueOfferingIds) {
    const offering = selectedOfferings.find((o) => o.id === id);
    if (!offering) {
      failures.push({
        code: "OFFERING_UNAVAILABLE",
        offeringId: id,
        message: "A selected offering could not be found.",
      });
      continue;
    }

    const label = `${offering.course.code} Sec ${offering.section}`;
    selectedCredits += offering.course.credits;

    if (
      !offering.isOpen ||
      !offering.course.isActive ||
      offering.semesterId !== windowStatus.semester.id
    ) {
      failures.push({
        code: "OFFERING_UNAVAILABLE",
        offeringId: offering.id,
        message: `${label} is not open for registration this semester.`,
      });
    }

    // Rule 4: No duplicate registration
    if (
      existingOfferingIds.has(offering.id) ||
      existingCourseIds.has(offering.course.id)
    ) {
      failures.push({
        code: "DUPLICATE_REGISTRATION",
        offeringId: offering.id,
        message: `You are already registered (or pending) for ${offering.course.code}.`,
      });
    }

    // Rule 5: Prerequisites passed (published grades only)
    const missing = findMissingPrerequisites(
      offering.course.prerequisites.map((p) => ({
        courseId: p.prerequisite.id,
        code: p.prerequisite.code,
      })),
      passedCourseIds
    );
    if (missing.length > 0) {
      failures.push({
        code: "PREREQUISITE_NOT_MET",
        offeringId: offering.id,
        message: `${label} requires passing published grade(s) in: ${missing
          .map((m) => m.code)
          .join(", ")} (min grade points: ${minPass.toFixed(1)}).`,
      });
    }

    // Rule 8: Seats available
    const registeredCount = Math.max(
      offering._count.registrations,
      offering.enrolledCount
    );
    const seatsLeft = Math.max(0, offering.capacity - registeredCount);
    if (seatsLeft === 0) {
      failures.push({
        code: "NO_SEATS",
        offeringId: offering.id,
        message: `${label} is full (0 seats left).`,
      });
    }

    for (const s of offering.scheduleSlots) {
      allSlotsForClash.push({
        offeringId: offering.id,
        label,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      });
    }
  }

  // Rule 6: Timetable clashes (among selected AND vs already registered)
  const clashes = findTimetableClashes(allSlotsForClash);
  for (const clash of clashes) {
    const involvesSelected =
      uniqueOfferingIds.includes(clash.offeringA) ||
      uniqueOfferingIds.includes(clash.offeringB);
    if (!involvesSelected) continue;
    failures.push({
      code: "TIMETABLE_CLASH",
      offeringId: clash.offeringA,
      message: clash.message,
    });
  }

  // Rule 7: Credit limit
  const projectedTotalCredits = existingCredits + selectedCredits;
  if (maxCredits !== null && projectedTotalCredits > maxCredits) {
    failures.push({
      code: "CREDIT_LIMIT_EXCEEDED",
      message: `Projected total of ${projectedTotalCredits} credits exceeds the maximum limit of ${maxCredits} credits.`,
    });
  }

  return {
    eligible: failures.length === 0,
    existingCredits,
    selectedCredits,
    projectedTotalCredits,
    minCredits,
    maxCredits,
    failures,
  };
}
