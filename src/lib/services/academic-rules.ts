import { prisma } from "@/lib/prisma";
import { computeDegreeAudit } from "@/lib/services/academic-rules-core";
import { getMinPassGradePoints } from "@/lib/services/registration-rules";

export async function getDegreeAuditForStudentUser(userId: string) {
  const student = await prisma.studentProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      department: { select: { name: true, code: true } },
      program: { select: { id: true, code: true, name: true } },
      curriculumVersion: {
        select: {
          id: true,
          versionLabel: true,
          totalCreditsRequired: true,
          courses: {
            orderBy: [{ yearLevel: "asc" }, { term: "asc" }],
            select: {
              courseId: true,
              yearLevel: true,
              term: true,
              category: true,
              course: { select: { code: true, title: true, credits: true } },
            },
          },
        },
      },
      registrations: {
        where: { status: "REGISTERED" },
        select: {
          offering: { select: { courseId: true } },
          grade: {
            select: {
              isPublished: true,
              gradePoints: true,
              gradeSheet: { select: { status: true } },
            },
          },
        },
      },
    },
  });

  if (!student) return null;

  const minPass = getMinPassGradePoints();
  const passedCourseIds = new Set<string>();
  const inProgressCourseIds = new Set<string>();

  for (const reg of student.registrations) {
    const courseId = reg.offering.courseId;
    if (
      reg.grade?.isPublished &&
      reg.grade.gradeSheet.status === "PUBLISHED" &&
      (reg.grade.gradePoints ?? 0) >= minPass
    ) {
      passedCourseIds.add(courseId);
    } else {
      inProgressCourseIds.add(courseId);
    }
  }

  const equivalencies = await prisma.courseEquivalency.findMany({
    select: { courseId: true, equivalentCourseId: true },
  });

  const curriculumCourses =
    student.curriculumVersion?.courses.map((c) => ({
      courseId: c.courseId,
      code: c.course.code,
      title: c.course.title,
      credits: c.course.credits,
      yearLevel: c.yearLevel,
      term: c.term,
      category: c.category,
    })) ?? [];

  const audit = computeDegreeAudit({
    curriculumCourses,
    passedCourseIds,
    inProgressCourseIds,
    equivalencies,
  });

  return {
    student: {
      departmentName: student.department.name,
      programName: student.program?.name ?? null,
      programCode: student.program?.code ?? null,
      curriculumLabel: student.curriculumVersion?.versionLabel ?? null,
      totalCreditsRequired:
        student.curriculumVersion?.totalCreditsRequired ?? 0,
    },
    audit,
  };
}

export async function getAcademicStandingOverview() {
  const [policy, creditLimits, retakePolicy, records] = await Promise.all([
    prisma.academicStandingPolicy.findFirst({
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    prisma.standingCreditLimit.findMany({
      orderBy: { standing: "asc" },
    }),
    prisma.retakePolicy.findFirst({
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    prisma.academicStandingRecord.findMany({
      take: 100,
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        sgpa: true,
        cgpa: true,
        calculatedStanding: true,
        finalStanding: true,
        consecutiveProbationCount: true,
        autoHoldCreated: true,
        reviewedAt: true,
        notes: true,
        student: {
          select: {
            user: { select: { name: true, institutionalId: true, email: true } },
            department: { select: { code: true } },
          },
        },
        semester: { select: { name: true } },
      },
    }),
  ]);

  return { policy, creditLimits, retakePolicy, records };
}
