import { prisma } from "@/lib/prisma";
import {
  getRegistrationWindowStatus,
  type RegistrationWindowStatus,
} from "@/lib/services/registration-window";

export interface AvailableOfferingSummary {
  id: string;
  section: string;
  capacity: number;
  registeredCount: number;
  seatsLeft: number;
  isOpen: boolean;
  course: {
    id: string;
    code: string;
    title: string;
    credits: number;
    lectureHours: number;
    labHours: number;
    description: string | null;
    department: { code: string; name: string };
    prerequisites: Array<{ code: string; title: string }>;
  };
  scheduleSlots: Array<{
    id: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    room: string;
    slotType: string;
  }>;
  instructors: Array<{ name: string; isPrimary: boolean }>;
}

export interface AvailableCoursesResult {
  studentProfile: {
    id: string;
    yearLevel: number;
    department: { id: string; code: string; name: string };
  } | null;
  windowStatus: RegistrationWindowStatus;
  offerings: AvailableOfferingSummary[];
  emptyReason: string | null;
}

/**
 * Returns active-semester course offerings strictly filtered to the student's
 * department and active (non-archived) courses.
 */
export async function getStudentAvailableOfferings(
  userId: string,
  searchQuery?: string
): Promise<AvailableCoursesResult> {
  const [studentProfile, windowStatus] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        yearLevel: true,
        department: { select: { id: true, code: true, name: true } },
      },
    }),
    getRegistrationWindowStatus(),
  ]);

  if (!studentProfile) {
    return {
      studentProfile: null,
      windowStatus,
      offerings: [],
      emptyReason:
        "No student profile is linked to your account yet. Please contact the Registrar office.",
    };
  }

  if (!windowStatus.semester) {
    return {
      studentProfile,
      windowStatus,
      offerings: [],
      emptyReason:
        "There is no active semester configured right now, so no course offerings are available.",
    };
  }

  const q = searchQuery?.trim() ?? "";

  const rows = await prisma.courseOffering.findMany({
    where: {
      semesterId: windowStatus.semester.id,
      isOpen: true,
      course: {
        isActive: true, // Hide archived courses
        departmentId: studentProfile.department.id, // Exclude other departments
        ...(q
          ? {
              OR: [
                { code: { contains: q, mode: "insensitive" } },
                { title: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
    },
    orderBy: [{ course: { code: "asc" } }, { section: "asc" }],
    select: {
      id: true,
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
          lectureHours: true,
          labHours: true,
          description: true,
          department: { select: { code: true, name: true } },
          prerequisites: {
            select: {
              prerequisite: { select: { code: true, title: true } },
            },
          },
        },
      },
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
          isPrimary: true,
          instructor: { select: { user: { select: { name: true } } } },
        },
      },
      _count: {
        select: {
          registrations: { where: { status: "REGISTERED" } },
        },
      },
    },
  });

  const offerings: AvailableOfferingSummary[] = rows.map((row) => {
    const registeredCount = Math.max(
      row._count.registrations,
      row.enrolledCount
    );
    return {
      id: row.id,
      section: row.section,
      capacity: row.capacity,
      registeredCount,
      seatsLeft: Math.max(0, row.capacity - registeredCount),
      isOpen: row.isOpen,
      course: {
        id: row.course.id,
        code: row.course.code,
        title: row.course.title,
        credits: row.course.credits,
        lectureHours: row.course.lectureHours,
        labHours: row.course.labHours,
        description: row.course.description,
        department: row.course.department,
        prerequisites: row.course.prerequisites.map((p) => p.prerequisite),
      },
      scheduleSlots: row.scheduleSlots,
      instructors: row.instructorAssignments.map((a) => ({
        name: a.instructor.user.name,
        isPrimary: a.isPrimary,
      })),
    };
  });

  let emptyReason: string | null = null;
  if (offerings.length === 0) {
    emptyReason = q
      ? `No active courses in ${studentProfile.department.name} matched "${q}".`
      : `There are no open course offerings for ${studentProfile.department.name} in ${windowStatus.semester.name}.`;
  }

  return {
    studentProfile,
    windowStatus,
    offerings,
    emptyReason,
  };
}

/**
 * Loads a single offering detail strictly if it belongs to the student's
 * department, the active semester, and an active (non-archived) course.
 */
export async function getAvailableOfferingDetail(
  userId: string,
  offeringId: string
): Promise<{
  offering: AvailableOfferingSummary | null;
  windowStatus: RegistrationWindowStatus;
}> {
  const [studentProfile, windowStatus] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId },
      select: { departmentId: true },
    }),
    getRegistrationWindowStatus(),
  ]);

  if (!studentProfile || !windowStatus.semester) {
    return { offering: null, windowStatus };
  }

  const row = await prisma.courseOffering.findFirst({
    where: {
      id: offeringId,
      semesterId: windowStatus.semester.id,
      course: {
        isActive: true,
        departmentId: studentProfile.departmentId,
      },
    },
    select: {
      id: true,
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
          lectureHours: true,
          labHours: true,
          description: true,
          department: { select: { code: true, name: true } },
          prerequisites: {
            select: {
              prerequisite: { select: { code: true, title: true } },
            },
          },
        },
      },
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
          isPrimary: true,
          instructor: { select: { user: { select: { name: true } } } },
        },
      },
      _count: {
        select: {
          registrations: { where: { status: "REGISTERED" } },
        },
      },
    },
  });

  if (!row) {
    return { offering: null, windowStatus };
  }

  const registeredCount = Math.max(row._count.registrations, row.enrolledCount);

  return {
    windowStatus,
    offering: {
      id: row.id,
      section: row.section,
      capacity: row.capacity,
      registeredCount,
      seatsLeft: Math.max(0, row.capacity - registeredCount),
      isOpen: row.isOpen,
      course: {
        id: row.course.id,
        code: row.course.code,
        title: row.course.title,
        credits: row.course.credits,
        lectureHours: row.course.lectureHours,
        labHours: row.course.labHours,
        description: row.course.description,
        department: row.course.department,
        prerequisites: row.course.prerequisites.map((p) => p.prerequisite),
      },
      scheduleSlots: row.scheduleSlots,
      instructors: row.instructorAssignments.map((a) => ({
        name: a.instructor.user.name,
        isPrimary: a.isPrimary,
      })),
    },
  };
}
