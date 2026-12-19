import { prisma } from "@/lib/prisma";
import {
  buildStudentAcademicReport,
  type PublishedGradeInput,
  type StudentAcademicReport,
} from "@/lib/services/gpa-core";

export interface StudentGradeReportData {
  student: {
    name: string;
    email: string;
    institutionalId: string;
    departmentName: string;
    admissionYear: number;
  } | null;
  report: StudentAcademicReport;
}

/**
 * Loads strictly PUBLISHED grades for the authenticated student's own userId.
 * Never accepts a studentId parameter from URL/client input.
 */
export async function getStudentPublishedGrades(
  userId: string
): Promise<StudentGradeReportData> {
  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      admissionYear: true,
      department: { select: { name: true, code: true } },
      user: { select: { name: true, email: true, institutionalId: true } },
    },
  });

  if (!studentProfile) {
    return {
      student: null,
      report: buildStudentAcademicReport([]),
    };
  }

  const gradeRows = await prisma.grade.findMany({
    where: {
      isPublished: true,
      gradeSheet: { status: "PUBLISHED" },
      registration: { studentId: studentProfile.id },
      letterGrade: { not: null },
      gradePoints: { not: null },
    },
    select: {
      letterGrade: true,
      gradePoints: true,
      createdAt: true,
      gradeSheet: { select: { publishedAt: true } },
      registration: {
        select: {
          semester: {
            select: {
              id: true,
              name: true,
              startDate: true,
              academicYear: { select: { label: true } },
            },
          },
          offering: {
            select: {
              course: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  credits: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const normalized: PublishedGradeInput[] = gradeRows.map((row) => ({
    courseId: row.registration.offering.course.id,
    courseCode: row.registration.offering.course.code,
    courseTitle: row.registration.offering.course.title,
    credits: row.registration.offering.course.credits,
    letterGrade: row.letterGrade!,
    gradePoints: row.gradePoints!,
    semesterId: row.registration.semester.id,
    semesterName: row.registration.semester.name,
    academicYearLabel: row.registration.semester.academicYear.label,
    semesterStartDate: row.registration.semester.startDate,
    publishedAt: row.gradeSheet.publishedAt ?? row.createdAt,
  }));

  return {
    student: {
      name: studentProfile.user.name,
      email: studentProfile.user.email,
      institutionalId: studentProfile.user.institutionalId ?? "—",
      departmentName: `${studentProfile.department.name} (${studentProfile.department.code})`,
      admissionYear: studentProfile.admissionYear,
    },
    report: buildStudentAcademicReport(normalized),
  };
}
