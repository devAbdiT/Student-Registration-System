import type { Prisma, RegistrationStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const REGISTRATION_PAGE_SIZE = 10;

export const REGISTRATION_STATUSES: RegistrationStatus[] = [
  "PENDING",
  "REGISTERED",
  "REJECTED",
  "WAITLISTED",
  "DROPPED",
];

function normalizePage(rawPage?: number | string): number {
  const num = Number(rawPage ?? 1);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.floor(num);
}

function normalizeStatus(raw?: string): RegistrationStatus | undefined {
  if (!raw) return undefined;
  return REGISTRATION_STATUSES.includes(raw as RegistrationStatus)
    ? (raw as RegistrationStatus)
    : undefined;
}

/**
 * Loads ONLY the authenticated student's own registration history.
 * Never accepts a studentId parameter from URL/client input.
 */
export async function getStudentRegistrationHistory(params: {
  userId: string;
  semesterId?: string;
  status?: string;
  q?: string;
  page?: number | string;
}) {
  const page = normalizePage(params.page);
  const status = normalizeStatus(params.status);
  const q = params.q?.trim() ?? "";

  const where: Prisma.RegistrationWhereInput = {
    student: { userId: params.userId },
    ...(params.semesterId ? { semesterId: params.semesterId } : {}),
    ...(status ? { status } : {}),
    ...(q
      ? {
          offering: {
            course: {
              OR: [
                { code: { contains: q, mode: "insensitive" } },
                { title: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        }
      : {}),
  };

  const [totalCount, rows, semesters] = await Promise.all([
    prisma.registration.count({ where }),
    prisma.registration.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * REGISTRATION_PAGE_SIZE,
      take: REGISTRATION_PAGE_SIZE,
      select: {
        id: true,
        status: true,
        registeredAt: true,
        createdAt: true,
        rejectionReason: true,
        semester: {
          select: {
            name: true,
            academicYear: { select: { label: true } },
          },
        },
        offering: {
          select: {
            section: true,
            course: { select: { code: true, title: true, credits: true } },
          },
        },
      },
    }),
    prisma.semester.findMany({
      orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
      select: { id: true, name: true },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / REGISTRATION_PAGE_SIZE));

  return {
    items: rows.map((row) => ({
      id: row.id,
      academicYear: row.semester.academicYear.label,
      semesterName: row.semester.name,
      courseCode: row.offering.course.code,
      courseTitle: row.offering.course.title,
      section: row.offering.section,
      credits: row.offering.course.credits,
      date: row.registeredAt ?? row.createdAt,
      status: row.status,
      rejectionReason: row.rejectionReason,
    })),
    totalCount,
    page: Math.min(page, totalPages),
    pageSize: REGISTRATION_PAGE_SIZE,
    totalPages,
    semesters,
  };
}

/**
 * Loads registrations for Registrar / Admin review with search, filters,
 * and server-side pagination.
 */
export async function getRegistrarRegistrations(params: {
  q?: string;
  semesterId?: string;
  departmentId?: string;
  courseId?: string;
  status?: string;
  page?: number | string;
}) {
  const page = normalizePage(params.page);
  const status = normalizeStatus(params.status);
  const q = params.q?.trim() ?? "";

  const where: Prisma.RegistrationWhereInput = {
    ...(params.semesterId ? { semesterId: params.semesterId } : {}),
    ...(status ? { status } : {}),
    ...(params.departmentId
      ? { student: { departmentId: params.departmentId } }
      : {}),
    ...(params.courseId ? { offering: { courseId: params.courseId } } : {}),
    ...(q
      ? {
          OR: [
            {
              student: {
                user: {
                  OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { email: { contains: q, mode: "insensitive" } },
                    { institutionalId: { contains: q, mode: "insensitive" } },
                  ],
                },
              },
            },
            {
              offering: {
                course: {
                  OR: [
                    { code: { contains: q, mode: "insensitive" } },
                    { title: { contains: q, mode: "insensitive" } },
                  ],
                },
              },
            },
          ],
        }
      : {}),
  };

  const [totalCount, rows, semesters, departments, courses] = await Promise.all(
    [
      prisma.registration.count({ where }),
      prisma.registration.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * REGISTRATION_PAGE_SIZE,
        take: REGISTRATION_PAGE_SIZE,
        select: {
          id: true,
          status: true,
          registeredAt: true,
          createdAt: true,
          student: {
            select: {
              department: { select: { code: true, name: true } },
              user: {
                select: { name: true, email: true, institutionalId: true },
              },
            },
          },
          semester: {
            select: {
              name: true,
              academicYear: { select: { label: true } },
            },
          },
          offering: {
            select: {
              section: true,
              course: { select: { code: true, title: true, credits: true } },
            },
          },
        },
      }),
      prisma.semester.findMany({
        orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
        select: { id: true, name: true },
      }),
      prisma.department.findMany({
        orderBy: { name: "asc" },
        select: { id: true, code: true, name: true },
      }),
      prisma.course.findMany({
        orderBy: { code: "asc" },
        select: { id: true, code: true, title: true },
      }),
    ]
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / REGISTRATION_PAGE_SIZE));

  return {
    items: rows.map((row) => ({
      id: row.id,
      studentName: row.student.user.name,
      studentEmail: row.student.user.email,
      studentId: row.student.user.institutionalId ?? "—",
      departmentCode: row.student.department.code,
      semesterName: row.semester.name,
      academicYear: row.semester.academicYear.label,
      courseCode: row.offering.course.code,
      courseTitle: row.offering.course.title,
      section: row.offering.section,
      credits: row.offering.course.credits,
      date: row.registeredAt ?? row.createdAt,
      status: row.status,
    })),
    totalCount,
    page: Math.min(page, totalPages),
    pageSize: REGISTRATION_PAGE_SIZE,
    totalPages,
    semesters,
    departments,
    courses,
  };
}
