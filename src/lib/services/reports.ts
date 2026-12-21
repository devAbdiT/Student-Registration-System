import type { Prisma } from "@/generated/prisma/client";
import { redactSensitiveMetadata } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";

export const REPORT_TYPES = [
  "registered-students",
  "course-list",
  "enrollment",
  "academic-records",
  "grades",
  "instructor-assignments",
] as const;

export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_LABELS: Record<ReportType, string> = {
  "registered-students": "Registered Students",
  "course-list": "Course Catalog List",
  enrollment: "Offering Enrollment & Capacity",
  "academic-records": "Student Academic Records",
  grades: "Published Grades",
  "instructor-assignments": "Instructor Assignments",
};

export const REPORTS_PAGE_SIZE = 20;

export function isReportType(value?: string): value is ReportType {
  return Boolean(value && REPORT_TYPES.includes(value as ReportType));
}

function normalizePage(raw?: number | string): number {
  const num = Number(raw ?? 1);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.floor(num);
}

/**
 * Exact database counts for Admin and Registrar dashboards.
 */
export async function getDashboardStatistics() {
  const now = new Date();

  const [
    students,
    instructors,
    staff,
    activeCourses,
    registrations,
    pendingAddDrops,
    activeAnnouncements,
    pendingFeedback,
    totalSheets,
    publishedSheets,
    approvedSheets,
    submittedSheets,
    draftSheets,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "INSTRUCTOR" } }),
    prisma.user.count({ where: { role: { in: ["REGISTRAR", "ADMIN"] } } }),
    prisma.course.count({ where: { isActive: true } }),
    prisma.registration.count({ where: { status: "REGISTERED" } }),
    prisma.addDropRequest.count({
      where: { status: { in: ["PENDING_ADVISOR", "PENDING_HEAD"] } },
    }),
    prisma.announcement.count({
      where: {
        status: "PUBLISHED",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
    }),
    prisma.feedback.count({
      where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    }),
    prisma.gradeSheet.count(),
    prisma.gradeSheet.count({ where: { status: "PUBLISHED" } }),
    prisma.gradeSheet.count({ where: { status: "APPROVED" } }),
    prisma.gradeSheet.count({ where: { status: "SUBMITTED" } }),
    prisma.gradeSheet.count({
      where: { status: { in: ["DRAFT", "RETURNED"] } },
    }),
  ]);

  return {
    students,
    instructors,
    staff,
    activeCourses,
    registrations,
    pendingAddDrops,
    activeAnnouncements,
    pendingFeedback,
    gradeProgress: {
      totalSheets,
      publishedSheets,
      approvedSheets,
      submittedSheets,
      draftSheets,
    },
  };
}

export interface ReportTableResult {
  type: ReportType;
  title: string;
  headers: string[];
  rows: string[][];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function getReportTableData(params: {
  type: ReportType;
  semesterId?: string;
  departmentId?: string;
  page?: number | string;
  pageSize?: number;
}): Promise<ReportTableResult> {
  const pageSize = params.pageSize ?? REPORTS_PAGE_SIZE;
  const page = normalizePage(params.page);
  const skip = (page - 1) * pageSize;

  switch (params.type) {
    case "registered-students": {
      const where: Prisma.RegistrationWhereInput = {
        status: "REGISTERED",
        ...(params.semesterId ? { semesterId: params.semesterId } : {}),
        ...(params.departmentId
          ? { student: { departmentId: params.departmentId } }
          : {}),
      };
      const [totalCount, items] = await Promise.all([
        prisma.registration.count({ where }),
        prisma.registration.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: pageSize,
          select: {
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
            semester: { select: { name: true } },
          },
        }),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        type: params.type,
        title: REPORT_LABELS[params.type],
        headers: ["Student", "ID", "Dept", "Course", "Semester"],
        rows: items.map((r) => [
          r.student.user.name,
          r.student.user.institutionalId ?? "—",
          r.student.department.code,
          `${r.offering.course.code} (${r.offering.section})`,
          r.semester.name,
        ]),
        totalCount,
        page: Math.min(page, totalPages),
        pageSize,
        totalPages,
      };
    }

    case "course-list": {
      const where: Prisma.CourseWhereInput = {
        ...(params.departmentId ? { departmentId: params.departmentId } : {}),
      };
      const [totalCount, items] = await Promise.all([
        prisma.course.count({ where }),
        prisma.course.findMany({
          where,
          orderBy: { code: "asc" },
          skip,
          take: pageSize,
          select: {
            code: true,
            title: true,
            credits: true,
            isActive: true,
            department: { select: { code: true } },
          },
        }),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        type: params.type,
        title: REPORT_LABELS[params.type],
        headers: ["Code", "Title", "Dept", "Credits", "Status"],
        rows: items.map((c) => [
          c.code,
          c.title,
          c.department.code,
          String(c.credits),
          c.isActive ? "Active" : "Archived",
        ]),
        totalCount,
        page: Math.min(page, totalPages),
        pageSize,
        totalPages,
      };
    }

    case "enrollment": {
      const where: Prisma.CourseOfferingWhereInput = {
        ...(params.semesterId ? { semesterId: params.semesterId } : {}),
        ...(params.departmentId
          ? { course: { departmentId: params.departmentId } }
          : {}),
      };
      const [totalCount, items] = await Promise.all([
        prisma.courseOffering.count({ where }),
        prisma.courseOffering.findMany({
          where,
          orderBy: [{ course: { code: "asc" } }, { section: "asc" }],
          skip,
          take: pageSize,
          select: {
            section: true,
            capacity: true,
            enrolledCount: true,
            course: { select: { code: true, title: true } },
            semester: { select: { name: true } },
            _count: {
              select: {
                registrations: { where: { status: "REGISTERED" } },
                waitlistEntries: { where: { status: "WAITING" } },
              },
            },
          },
        }),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        type: params.type,
        title: REPORT_LABELS[params.type],
        headers: ["Course", "Semester", "Registered", "Capacity", "Waitlist"],
        rows: items.map((o) => [
          `${o.course.code} (${o.section})`,
          o.semester.name,
          String(Math.max(o._count.registrations, o.enrolledCount)),
          String(o.capacity),
          String(o._count.waitlistEntries),
        ]),
        totalCount,
        page: Math.min(page, totalPages),
        pageSize,
        totalPages,
      };
    }

    case "academic-records": {
      const where: Prisma.StudentProfileWhereInput = {
        ...(params.departmentId ? { departmentId: params.departmentId } : {}),
      };
      const [totalCount, items] = await Promise.all([
        prisma.studentProfile.count({ where }),
        prisma.studentProfile.findMany({
          where,
          orderBy: { user: { name: "asc" } },
          skip,
          take: pageSize,
          select: {
            admissionYear: true,
            yearLevel: true,
            programType: true,
            department: { select: { code: true } },
            user: { select: { name: true, institutionalId: true, status: true } },
            _count: {
              select: { academicHolds: { where: { isActive: true } } },
            },
          },
        }),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        type: params.type,
        title: REPORT_LABELS[params.type],
        headers: ["Student", "ID", "Dept", "Year / Program", "Active Holds"],
        rows: items.map((s) => [
          s.user.name,
          s.user.institutionalId ?? "—",
          s.department.code,
          `Y${s.yearLevel} (${s.programType}, ${s.admissionYear})`,
          String(s._count.academicHolds),
        ]),
        totalCount,
        page: Math.min(page, totalPages),
        pageSize,
        totalPages,
      };
    }

    case "grades": {
      const where: Prisma.GradeWhereInput = {
        isPublished: true,
        gradeSheet: { status: "PUBLISHED" },
        ...(params.semesterId
          ? { registration: { semesterId: params.semesterId } }
          : {}),
        ...(params.departmentId
          ? { registration: { student: { departmentId: params.departmentId } } }
          : {}),
      };
      const [totalCount, items] = await Promise.all([
        prisma.grade.count({ where }),
        prisma.grade.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: pageSize,
          select: {
            letterGrade: true,
            gradePoints: true,
            registration: {
              select: {
                student: {
                  select: { user: { select: { name: true, institutionalId: true } } },
                },
                offering: {
                  select: {
                    section: true,
                    course: { select: { code: true } },
                  },
                },
                semester: { select: { name: true } },
              },
            },
          },
        }),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        type: params.type,
        title: REPORT_LABELS[params.type],
        headers: ["Student", "ID", "Course", "Semester", "Grade (Pts)"],
        rows: items.map((g) => [
          g.registration.student.user.name,
          g.registration.student.user.institutionalId ?? "—",
          `${g.registration.offering.course.code} (${g.registration.offering.section})`,
          g.registration.semester.name,
          `${g.letterGrade ?? "—"} (${g.gradePoints?.toFixed(2) ?? "—"})`,
        ]),
        totalCount,
        page: Math.min(page, totalPages),
        pageSize,
        totalPages,
      };
    }

    case "instructor-assignments": {
      const where: Prisma.InstructorAssignmentWhereInput = {
        ...(params.semesterId
          ? { offering: { semesterId: params.semesterId } }
          : {}),
        ...(params.departmentId
          ? { offering: { course: { departmentId: params.departmentId } } }
          : {}),
      };
      const [totalCount, items] = await Promise.all([
        prisma.instructorAssignment.count({ where }),
        prisma.instructorAssignment.findMany({
          where,
          orderBy: { assignedAt: "desc" },
          skip,
          take: pageSize,
          select: {
            isPrimary: true,
            instructor: {
              select: {
                user: { select: { name: true, institutionalId: true } },
                department: { select: { code: true } },
              },
            },
            offering: {
              select: {
                section: true,
                course: { select: { code: true } },
                semester: { select: { name: true } },
              },
            },
          },
        }),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      return {
        type: params.type,
        title: REPORT_LABELS[params.type],
        headers: ["Instructor", "Dept", "Course", "Semester", "Role"],
        rows: items.map((a) => [
          a.instructor.user.name,
          a.instructor.department.code,
          `${a.offering.course.code} (${a.offering.section})`,
          a.offering.semester.name,
          a.isPrimary ? "Primary" : "Co-Instructor",
        ]),
        totalCount,
        page: Math.min(page, totalPages),
        pageSize,
        totalPages,
      };
    }
  }
}

export async function getActivityLogViewer(params: {
  q?: string;
  page?: number | string;
}) {
  const pageSize = 25;
  const page = normalizePage(params.page);
  const q = params.q?.trim() ?? "";

  const where: Prisma.ActivityLogWhereInput = q
    ? {
        OR: [
          { action: { contains: q, mode: "insensitive" } },
          { entityType: { contains: q, mode: "insensitive" } },
          { actor: { email: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};

  const [totalCount, rows] = await Promise.all([
    prisma.activityLog.count({ where }),
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        ipAddress: true,
        createdAt: true,
        actor: { select: { email: true, role: true } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return {
    items: rows.map((r) => ({
      ...r,
      metadata: r.metadata ? redactSensitiveMetadata(r.metadata) : null,
    })),
    totalCount,
    page: Math.min(page, totalPages),
    totalPages,
  };
}
