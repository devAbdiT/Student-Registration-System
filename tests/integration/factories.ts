import type { PrismaClient } from "@/generated/prisma/client";

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${Date.now()}-${seq}`;
}

export async function createTestAcademicFixture(prisma: PrismaClient) {
  const tag = nextId("fix");

  const department = await prisma.department.create({
    data: {
      code: `D${seq}${String(Date.now()).slice(-4)}`,
      name: `Test Department ${tag}`,
    },
  });

  const academicYear = await prisma.academicYear.create({
    data: {
      label: `2026/27-${tag}`,
      startDate: new Date("2026-09-01T00:00:00Z"),
      endDate: new Date("2027-07-01T00:00:00Z"),
    },
  });

  const semester = await prisma.semester.create({
    data: {
      academicYearId: academicYear.id,
      term: "SEMESTER_1",
      name: `Test Semester ${tag}`,
      startDate: new Date("2026-09-01T00:00:00Z"),
      endDate: new Date("2027-01-31T00:00:00Z"),
      isActive: false,
    },
  });

  const course = await prisma.course.create({
    data: {
      code: `CS${seq}${String(Date.now()).slice(-4)}`,
      title: `Concurrency Test Course ${tag}`,
      credits: 3,
      departmentId: department.id,
      isActive: true,
    },
  });

  const offering = await prisma.courseOffering.create({
    data: {
      courseId: course.id,
      semesterId: semester.id,
      section: "A",
      capacity: 1,
      enrolledCount: 0,
      isOpen: true,
    },
  });

  return { department, academicYear, semester, course, offering };
}

export async function createTestStudent(
  prisma: PrismaClient,
  departmentId: string,
  index: number
) {
  const tag = nextId(`s${index}`);
  const user = await prisma.user.create({
    data: {
      name: `Test Student ${index}`,
      email: `${tag}@test.jit.edu.et`,
      institutionalId: `JIT/STD/2026/${String(index).padStart(3, "0")}-${seq}`,
      role: "STUDENT",
      status: "ACTIVE",
    },
  });

  const profile = await prisma.studentProfile.create({
    data: {
      userId: user.id,
      departmentId,
      admissionYear: 2026,
      yearLevel: 1,
    },
  });

  return { user, profile };
}
