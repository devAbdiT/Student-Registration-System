import type { AddDropType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createNotification } from "@/lib/services/notifications";
import { checkRegistrationEligibility } from "@/lib/services/registration-rules";
import { getRegistrationWindowStatus } from "@/lib/services/registration-window";

export interface SubmitAddDropResult {
  ok: boolean;
  requestId?: string;
  message?: string;
  errors: string[];
}

/**
 * Creates an ADD or DROP request inside the add/drop window WITHOUT changing
 * Registration records yet (changes happen only after both approvals in Step 7.2).
 */
export async function submitAddDropRequest(params: {
  userId: string;
  offeringId: string;
  type: AddDropType;
  reason: string;
  now?: Date;
}): Promise<SubmitAddDropResult> {
  const windowStatus = await getRegistrationWindowStatus(undefined, params.now);

  // Check 1: Must be inside the add/drop window (Africa/Addis_Ababa)
  if (!windowStatus.addDrop.isOpen || !windowStatus.semester) {
    return {
      ok: false,
      errors: [windowStatus.addDrop.reason],
    };
  }

  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: params.userId },
    select: {
      id: true,
      user: { select: { name: true } },
      advisorAssignments: {
        where: { isActive: true },
        select: {
          instructor: { select: { userId: true } },
        },
      },
    },
  });

  if (!studentProfile) {
    return {
      ok: false,
      errors: ["No student profile is linked to your account."],
    };
  }

  const offering = await prisma.courseOffering.findUnique({
    where: { id: params.offeringId },
    select: {
      id: true,
      section: true,
      semesterId: true,
      course: { select: { code: true, title: true } },
    },
  });

  if (!offering || offering.semesterId !== windowStatus.semester.id) {
    return {
      ok: false,
      errors: ["Selected offering is not part of the active semester."],
    };
  }

  // Check 2: No two open requests for the same offering
  const existingOpen = await prisma.addDropRequest.findFirst({
    where: {
      studentId: studentProfile.id,
      offeringId: offering.id,
      status: { in: ["PENDING_ADVISOR", "PENDING_HEAD"] },
    },
    select: { id: true, type: true, status: true },
  });

  if (existingOpen) {
    return {
      ok: false,
      errors: [
        `You already have an open ${existingOpen.type} request for ${offering.course.code} Sec ${offering.section} (${existingOpen.status}).`,
      ],
    };
  }

  const label = `${offering.course.code} Sec ${offering.section}`;

  // Check 3: ADD runs registration rules; DROP requires a current REGISTERED registration
  if (params.type === "ADD") {
    const eligibility = await checkRegistrationEligibility({
      userId: params.userId,
      offeringIds: [offering.id],
      now: params.now,
    });

    // Regular registration period may be closed while add/drop window is open
    const relevantFailures = eligibility.failures.filter(
      (f) => f.code !== "PERIOD_CLOSED"
    );

    if (relevantFailures.length > 0) {
      return {
        ok: false,
        errors: relevantFailures.map((f) => f.message),
      };
    }
  } else {
    const activeRegistration = await prisma.registration.findUnique({
      where: {
        studentId_offeringId: {
          studentId: studentProfile.id,
          offeringId: offering.id,
        },
      },
      select: { status: true },
    });

    if (!activeRegistration || activeRegistration.status !== "REGISTERED") {
      return {
        ok: false,
        errors: [
          `You can only submit a DROP request for a course you are currently registered in (${label}).`,
        ],
      };
    }
  }

  // Create request only — registration does NOT change until both approvals complete
  const created = await prisma.addDropRequest.create({
    data: {
      studentId: studentProfile.id,
      semesterId: windowStatus.semester.id,
      offeringId: offering.id,
      type: params.type,
      status: "PENDING_ADVISOR",
      reason: params.reason.trim(),
    },
    select: { id: true },
  });

  await createNotification({
    userId: params.userId,
    title: `${params.type} Request Submitted`,
    message: `Your ${params.type} request for ${label} is now awaiting advisor review.`,
    link: "/dashboard/student/add-drop",
  });

  for (const advisor of studentProfile.advisorAssignments) {
    await createNotification({
      userId: advisor.instructor.userId,
      title: `New ${params.type} Request for Review`,
      message: `${studentProfile.user.name} submitted an ${params.type} request for ${label}.`,
      link: "/dashboard/instructor",
    });
  }

  return {
    ok: true,
    requestId: created.id,
    message: `${params.type} request submitted for ${label}. Registration will only change after advisor and department head approval.`,
    errors: [],
  };
}

export async function getStudentAddDropPageData(userId: string) {
  const [windowStatus, studentProfile] = await Promise.all([
    getRegistrationWindowStatus(),
    prisma.studentProfile.findUnique({
      where: { userId },
      select: { id: true, departmentId: true },
    }),
  ]);

  if (!studentProfile || !windowStatus.semester) {
    return {
      windowStatus,
      addableOfferings: [],
      droppableOfferings: [],
      requests: [],
    };
  }

  const [addable, registrations, requests] = await Promise.all([
    prisma.courseOffering.findMany({
      where: {
        semesterId: windowStatus.semester.id,
        isOpen: true,
        course: { isActive: true, departmentId: studentProfile.departmentId },
      },
      orderBy: [{ course: { code: "asc" } }, { section: "asc" }],
      select: {
        id: true,
        section: true,
        course: { select: { code: true, title: true, credits: true } },
      },
    }),
    prisma.registration.findMany({
      where: {
        studentId: studentProfile.id,
        semesterId: windowStatus.semester.id,
        status: "REGISTERED",
      },
      select: {
        offering: {
          select: {
            id: true,
            section: true,
            course: { select: { code: true, title: true, credits: true } },
          },
        },
      },
    }),
    prisma.addDropRequest.findMany({
      where: { studentId: studentProfile.id },
      orderBy: { submittedAt: "desc" },
      select: {
        id: true,
        type: true,
        status: true,
        reason: true,
        submittedAt: true,
        resolvedAt: true,
        offering: {
          select: {
            section: true,
            course: { select: { code: true, title: true } },
          },
        },
        semester: { select: { name: true } },
      },
    }),
  ]);

  return {
    windowStatus,
    addableOfferings: addable.map((o) => ({
      id: o.id,
      label: `${o.course.code} Sec ${o.section} — ${o.course.title} (${o.course.credits} cr)`,
    })),
    droppableOfferings: registrations.map((r) => ({
      id: r.offering.id,
      label: `${r.offering.course.code} Sec ${r.offering.section} — ${r.offering.course.title} (${r.offering.course.credits} cr)`,
    })),
    requests: requests.map((req) => ({
      id: req.id,
      type: req.type,
      status: req.status,
      reason: req.reason,
      submittedAt: req.submittedAt,
      courseLabel: `${req.offering.course.code} Sec ${req.offering.section} — ${req.offering.course.title}`,
      semesterName: req.semester.name,
    })),
  };
}
