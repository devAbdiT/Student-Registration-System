import "dotenv/config";
import bcrypt from "bcryptjs";
import {
  CalendarEventType,
  DayOfWeek,
  GradeSheetStatus,
  HoldType,
  RegistrationStatus,
  SemesterTerm,
  UserRole,
  UserStatus,
  AnnouncementStatus,
} from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";

async function upsertUserWithAccount(params: {
  email: string;
  name: string;
  institutionalId: string;
  role: UserRole;
  passwordHash: string;
}) {
  const user = await prisma.user.upsert({
    where: { email: params.email },
    update: {
      name: params.name,
      institutionalId: params.institutionalId,
      role: params.role,
      status: UserStatus.ACTIVE,
      emailVerified: true,
    },
    create: {
      email: params.email,
      name: params.name,
      institutionalId: params.institutionalId,
      role: params.role,
      status: UserStatus.ACTIVE,
      emailVerified: true,
    },
  });

  await prisma.account.upsert({
    where: {
      providerId_accountId: {
        providerId: "credential",
        accountId: user.id,
      },
    },
    update: {
      password: params.passwordHash,
    },
    create: {
      userId: user.id,
      providerId: "credential",
      accountId: user.id,
      password: params.passwordHash,
    },
  });

  return user;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run demo seed in production.");
  }

  const demoPassword = process.env.SEED_DEMO_PASSWORD || "DemoPass123!";
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  // 1. Departments
  const seDept = await prisma.department.upsert({
    where: { code: "SE" },
    update: { name: "Software Engineering" },
    create: {
      code: "SE",
      name: "Software Engineering",
      description: "Department of Software Engineering (fictional seed data)",
    },
  });

  const csDept = await prisma.department.upsert({
    where: { code: "CS" },
    update: { name: "Computer Science" },
    create: {
      code: "CS",
      name: "Computer Science",
      description: "Department of Computer Science (fictional seed data)",
    },
  });

  await prisma.department.upsert({
    where: { code: "ECE" },
    update: { name: "Electrical and Computer Engineering" },
    create: {
      code: "ECE",
      name: "Electrical and Computer Engineering",
      description:
        "Department of Electrical and Computer Engineering (fictional seed data)",
    },
  });

  // 2. Academic Years & Semesters (one past, one active)
  const pastYear = await prisma.academicYear.upsert({
    where: { label: "2025/2026" },
    update: {},
    create: {
      label: "2025/2026",
      startDate: new Date("2025-09-15T00:00:00.000Z"),
      endDate: new Date("2026-06-30T23:59:59.000Z"),
    },
  });

  const currentYear = await prisma.academicYear.upsert({
    where: { label: "2026/2027" },
    update: {},
    create: {
      label: "2026/2027",
      startDate: new Date("2026-09-15T00:00:00.000Z"),
      endDate: new Date("2027-06-30T23:59:59.000Z"),
    },
  });

  const pastSemester = await prisma.semester.upsert({
    where: {
      academicYearId_term: {
        academicYearId: pastYear.id,
        term: SemesterTerm.SEMESTER_1,
      },
    },
    update: { isActive: false },
    create: {
      academicYearId: pastYear.id,
      term: SemesterTerm.SEMESTER_1,
      name: "Semester 1 (2025/2026)",
      startDate: new Date("2025-09-15T00:00:00.000Z"),
      endDate: new Date("2026-01-31T23:59:59.000Z"),
      isActive: false,
    },
  });

  // Deactivate any other semester before activating currentSemester
  await prisma.semester.updateMany({
    where: { isActive: true },
    data: { isActive: false },
  });

  const activeSemester = await prisma.semester.upsert({
    where: {
      academicYearId_term: {
        academicYearId: currentYear.id,
        term: SemesterTerm.SEMESTER_1,
      },
    },
    update: { isActive: true },
    create: {
      academicYearId: currentYear.id,
      term: SemesterTerm.SEMESTER_1,
      name: "Semester 1 (2026/2027)",
      startDate: new Date("2026-09-15T00:00:00.000Z"),
      endDate: new Date("2027-01-31T23:59:59.000Z"),
      isActive: true,
    },
  });

  // 3. Registration Policy for Active Semester
  await prisma.registrationPolicy.upsert({
    where: { semesterId: activeSemester.id },
    update: {},
    create: {
      semesterId: activeSemester.id,
      minCredits: 12,
      maxCredits: 21,
      registrationOpenAt: new Date("2026-09-01T00:00:00.000Z"),
      registrationCloseAt: new Date("2026-10-15T23:59:59.000Z"),
      addDropOpenAt: new Date("2026-10-16T00:00:00.000Z"),
      addDropCloseAt: new Date("2026-10-30T23:59:59.000Z"),
      allowWaitlist: true,
    },
  });

  // 4. Users for every role
  const adminUser = await upsertUserWithAccount({
    email: "admin@jit.edu.et",
    name: "System Administrator",
    institutionalId: "JIT/ADM/001",
    role: UserRole.ADMIN,
    passwordHash,
  });

  await prisma.staffProfile.upsert({
    where: { userId: adminUser.id },
    update: { jobTitle: "System Administrator" },
    create: { userId: adminUser.id, jobTitle: "System Administrator" },
  });

  const registrarUser = await upsertUserWithAccount({
    email: "registrar@jit.edu.et",
    name: "Selamawit Bekele",
    institutionalId: "JIT/REG/001",
    role: UserRole.REGISTRAR,
    passwordHash,
  });

  await prisma.staffProfile.upsert({
    where: { userId: registrarUser.id },
    update: { jobTitle: "Chief Registrar" },
    create: { userId: registrarUser.id, jobTitle: "Chief Registrar" },
  });

  const instructor1User = await upsertUserWithAccount({
    email: "instructor1@jit.edu.et",
    name: "Dr. Dawit Mekonnen",
    institutionalId: "JIT/INS/001",
    role: UserRole.INSTRUCTOR,
    passwordHash,
  });

  const instructor1 = await prisma.instructorProfile.upsert({
    where: { userId: instructor1User.id },
    update: { departmentId: seDept.id },
    create: {
      userId: instructor1User.id,
      departmentId: seDept.id,
      academicRank: "Assistant Professor",
      officeLocation: "Block A, Room 204",
    },
  });

  const instructor2User = await upsertUserWithAccount({
    email: "instructor2@jit.edu.et",
    name: "Meron Tadesse",
    institutionalId: "JIT/INS/002",
    role: UserRole.INSTRUCTOR,
    passwordHash,
  });

  const instructor2 = await prisma.instructorProfile.upsert({
    where: { userId: instructor2User.id },
    update: { departmentId: csDept.id },
    create: {
      userId: instructor2User.id,
      departmentId: csDept.id,
      academicRank: "Lecturer",
      officeLocation: "Block B, Room 110",
    },
  });

  const student1User = await upsertUserWithAccount({
    email: "student1@jit.edu.et",
    name: "Abebe Kebede",
    institutionalId: "JIT/STD/2025/001",
    role: UserRole.STUDENT,
    passwordHash,
  });

  const student1 = await prisma.studentProfile.upsert({
    where: { userId: student1User.id },
    update: { departmentId: seDept.id },
    create: {
      userId: student1User.id,
      departmentId: seDept.id,
      admissionYear: 2025,
      yearLevel: 2,
    },
  });

  const student2User = await upsertUserWithAccount({
    email: "student2@jit.edu.et",
    name: "Hana Girma",
    institutionalId: "JIT/STD/2025/002",
    role: UserRole.STUDENT,
    passwordHash,
  });

  const student2 = await prisma.studentProfile.upsert({
    where: { userId: student2User.id },
    update: { departmentId: seDept.id },
    create: {
      userId: student2User.id,
      departmentId: seDept.id,
      admissionYear: 2025,
      yearLevel: 2,
    },
  });

  const student3User = await upsertUserWithAccount({
    email: "student3@jit.edu.et",
    name: "Yonas Alemu",
    institutionalId: "JIT/STD/2025/003",
    role: UserRole.STUDENT,
    passwordHash,
  });

  const student3 = await prisma.studentProfile.upsert({
    where: { userId: student3User.id },
    update: { departmentId: csDept.id },
    create: {
      userId: student3User.id,
      departmentId: csDept.id,
      admissionYear: 2025,
      yearLevel: 2,
    },
  });

  // 5. Advisor & Department Head Assignments
  await prisma.advisorAssignment.upsert({
    where: {
      studentId_instructorId: {
        studentId: student1.id,
        instructorId: instructor1.id,
      },
    },
    update: { isActive: true },
    create: {
      studentId: student1.id,
      instructorId: instructor1.id,
      departmentId: seDept.id,
      isActive: true,
    },
  });

  await prisma.advisorAssignment.upsert({
    where: {
      studentId_instructorId: {
        studentId: student2.id,
        instructorId: instructor1.id,
      },
    },
    update: { isActive: true },
    create: {
      studentId: student2.id,
      instructorId: instructor1.id,
      departmentId: seDept.id,
      isActive: true,
    },
  });

  await prisma.departmentHeadAssignment.upsert({
    where: { id: "seed-dept-head-se" },
    update: { isActive: true },
    create: {
      id: "seed-dept-head-se",
      departmentId: seDept.id,
      instructorId: instructor1.id,
      isActive: true,
    },
  });

  // 6. Courses & Prerequisites
  const math101 = await prisma.course.upsert({
    where: { code: "MATH101" },
    update: {},
    create: {
      code: "MATH101",
      title: "Calculus I",
      credits: 4,
      lectureHours: 3,
      labHours: 1,
      departmentId: csDept.id,
    },
  });

  const cs101 = await prisma.course.upsert({
    where: { code: "CS101" },
    update: {},
    create: {
      code: "CS101",
      title: "Introduction to Computing",
      credits: 3,
      lectureHours: 2,
      labHours: 2,
      departmentId: csDept.id,
    },
  });

  const cs201 = await prisma.course.upsert({
    where: { code: "CS201" },
    update: {},
    create: {
      code: "CS201",
      title: "Data Structures and Algorithms",
      credits: 3,
      lectureHours: 2,
      labHours: 2,
      departmentId: csDept.id,
    },
  });

  const se201 = await prisma.course.upsert({
    where: { code: "SE201" },
    update: {},
    create: {
      code: "SE201",
      title: "Software Engineering Principles",
      credits: 3,
      lectureHours: 3,
      labHours: 0,
      departmentId: seDept.id,
    },
  });

  const cs301 = await prisma.course.upsert({
    where: { code: "CS301" },
    update: {},
    create: {
      code: "CS301",
      title: "Database Management Systems",
      credits: 3,
      lectureHours: 2,
      labHours: 2,
      departmentId: csDept.id,
    },
  });

  // Prerequisites: CS201 -> CS101, SE201 -> CS101, CS301 -> CS201
  await prisma.coursePrerequisite.upsert({
    where: {
      courseId_prerequisiteId: { courseId: cs201.id, prerequisiteId: cs101.id },
    },
    update: {},
    create: { courseId: cs201.id, prerequisiteId: cs101.id },
  });

  await prisma.coursePrerequisite.upsert({
    where: {
      courseId_prerequisiteId: { courseId: se201.id, prerequisiteId: cs101.id },
    },
    update: {},
    create: { courseId: se201.id, prerequisiteId: cs101.id },
  });

  await prisma.coursePrerequisite.upsert({
    where: {
      courseId_prerequisiteId: { courseId: cs301.id, prerequisiteId: cs201.id },
    },
    update: {},
    create: { courseId: cs301.id, prerequisiteId: cs201.id },
  });

  // 7. Course Offerings, Schedule Slots & Instructor Assignments
  const pastCs101Offering = await prisma.courseOffering.upsert({
    where: {
      courseId_semesterId_section: {
        courseId: cs101.id,
        semesterId: pastSemester.id,
        section: "A",
      },
    },
    update: {},
    create: {
      courseId: cs101.id,
      semesterId: pastSemester.id,
      section: "A",
      capacity: 40,
      enrolledCount: 1,
      isOpen: false,
    },
  });

  // Nearly full offering: capacity 2, enrolledCount 1 (1 seat left!)
  const cs201Offering = await prisma.courseOffering.upsert({
    where: {
      courseId_semesterId_section: {
        courseId: cs201.id,
        semesterId: activeSemester.id,
        section: "A",
      },
    },
    update: {},
    create: {
      courseId: cs201.id,
      semesterId: activeSemester.id,
      section: "A",
      capacity: 2,
      enrolledCount: 1,
      isOpen: true,
    },
  });

  const se201Offering = await prisma.courseOffering.upsert({
    where: {
      courseId_semesterId_section: {
        courseId: se201.id,
        semesterId: activeSemester.id,
        section: "A",
      },
    },
    update: {},
    create: {
      courseId: se201.id,
      semesterId: activeSemester.id,
      section: "A",
      capacity: 30,
      enrolledCount: 0,
      isOpen: true,
    },
  });

  const math101Offering = await prisma.courseOffering.upsert({
    where: {
      courseId_semesterId_section: {
        courseId: math101.id,
        semesterId: activeSemester.id,
        section: "A",
      },
    },
    update: {},
    create: {
      courseId: math101.id,
      semesterId: activeSemester.id,
      section: "A",
      capacity: 40,
      enrolledCount: 0,
      isOpen: true,
    },
  });

  await prisma.scheduleSlot.upsert({
    where: { id: "seed-slot-cs201-mon" },
    update: {},
    create: {
      id: "seed-slot-cs201-mon",
      offeringId: cs201Offering.id,
      dayOfWeek: DayOfWeek.MONDAY,
      startTime: "08:30",
      endTime: "10:30",
      room: "B-201",
      slotType: "LECTURE",
    },
  });

  await prisma.scheduleSlot.upsert({
    where: { id: "seed-slot-se201-tue" },
    update: {},
    create: {
      id: "seed-slot-se201-tue",
      offeringId: se201Offering.id,
      dayOfWeek: DayOfWeek.TUESDAY,
      startTime: "10:30",
      endTime: "12:30",
      room: "A-105",
      slotType: "LECTURE",
    },
  });

  await prisma.scheduleSlot.upsert({
    where: { id: "seed-slot-math101-wed" },
    update: {},
    create: {
      id: "seed-slot-math101-wed",
      offeringId: math101Offering.id,
      dayOfWeek: DayOfWeek.WEDNESDAY,
      startTime: "14:00",
      endTime: "16:00",
      room: "C-302",
      slotType: "LECTURE",
    },
  });

  await prisma.instructorAssignment.upsert({
    where: {
      offeringId_instructorId: {
        offeringId: cs201Offering.id,
        instructorId: instructor2.id,
      },
    },
    update: {},
    create: {
      offeringId: cs201Offering.id,
      instructorId: instructor2.id,
      isPrimary: true,
    },
  });

  await prisma.instructorAssignment.upsert({
    where: {
      offeringId_instructorId: {
        offeringId: se201Offering.id,
        instructorId: instructor1.id,
      },
    },
    update: {},
    create: {
      offeringId: se201Offering.id,
      instructorId: instructor1.id,
      isPrimary: true,
    },
  });

  // 8. Registrations & Past Published Grades (for prerequisite checks)
  const pastRegistration = await prisma.registration.upsert({
    where: {
      studentId_offeringId: {
        studentId: student1.id,
        offeringId: pastCs101Offering.id,
      },
    },
    update: {},
    create: {
      studentId: student1.id,
      offeringId: pastCs101Offering.id,
      semesterId: pastSemester.id,
      status: RegistrationStatus.REGISTERED,
      registeredAt: new Date("2025-09-16T09:00:00.000Z"),
    },
  });

  // Student 3 takes 1 of 2 seats in nearly full CS201 offering
  await prisma.registration.upsert({
    where: {
      studentId_offeringId: {
        studentId: student3.id,
        offeringId: cs201Offering.id,
      },
    },
    update: {},
    create: {
      studentId: student3.id,
      offeringId: cs201Offering.id,
      semesterId: activeSemester.id,
      status: RegistrationStatus.REGISTERED,
      registeredAt: new Date("2026-09-10T10:00:00.000Z"),
    },
  });

  const pastGradeSheet = await prisma.gradeSheet.upsert({
    where: { offeringId: pastCs101Offering.id },
    update: {},
    create: {
      offeringId: pastCs101Offering.id,
      submittedById: instructor2.id,
      approvedById: registrarUser.id,
      status: GradeSheetStatus.PUBLISHED,
      submittedAt: new Date("2026-01-25T10:00:00.000Z"),
      approvedAt: new Date("2026-01-27T14:00:00.000Z"),
      publishedAt: new Date("2026-01-28T08:00:00.000Z"),
    },
  });

  await prisma.grade.upsert({
    where: { registrationId: pastRegistration.id },
    update: {},
    create: {
      registrationId: pastRegistration.id,
      gradeSheetId: pastGradeSheet.id,
      numericScore: 88,
      letterGrade: "A",
      gradePoints: 4.0,
      isPublished: true,
    },
  });

  // 9. Academic Hold on Student 2
  await prisma.academicHold.upsert({
    where: { id: "seed-hold-student2" },
    update: { isActive: true },
    create: {
      id: "seed-hold-student2",
      studentId: student2.id,
      placedById: registrarUser.id,
      type: HoldType.FINANCIAL,
      reason: "Outstanding library/tuition clearance required before registration.",
      isActive: true,
    },
  });

  // 10. Grading Scale & Bands
  const scale = await prisma.gradingScale.upsert({
    where: { name: "JIT Standard 4.0 Scale" },
    update: {},
    create: {
      name: "JIT Standard 4.0 Scale",
      description: "Default undergraduate 4.0 grading scale",
      isDefault: true,
      isActive: true,
    },
  });

  const bands = [
    { letter: "A", minScore: 85, maxScore: 100, gradePoints: 4.0, isPassing: true },
    { letter: "B+", minScore: 75, maxScore: 84.99, gradePoints: 3.5, isPassing: true },
    { letter: "B", minScore: 65, maxScore: 74.99, gradePoints: 3.0, isPassing: true },
    { letter: "C+", minScore: 55, maxScore: 64.99, gradePoints: 2.5, isPassing: true },
    { letter: "C", minScore: 45, maxScore: 54.99, gradePoints: 2.0, isPassing: true },
    { letter: "D", minScore: 35, maxScore: 44.99, gradePoints: 1.0, isPassing: false },
    { letter: "F", minScore: 0, maxScore: 34.99, gradePoints: 0.0, isPassing: false },
  ];

  for (const band of bands) {
    await prisma.gradeBand.upsert({
      where: {
        gradingScaleId_letter: {
          gradingScaleId: scale.id,
          letter: band.letter,
        },
      },
      update: {},
      create: {
        gradingScaleId: scale.id,
        ...band,
      },
    });
  }

  // 11. Communication & System Sample Records
  await prisma.announcement.upsert({
    where: { id: "seed-announcement-1" },
    update: {},
    create: {
      id: "seed-announcement-1",
      authorId: registrarUser.id,
      title: "Semester 1 (2026/2027) Registration Open",
      body: "Online course registration for Semester 1 is open. Check prerequisites and resolve any holds before submitting.",
      status: AnnouncementStatus.PUBLISHED,
      publishedAt: new Date("2026-09-01T08:00:00.000Z"),
    },
  });

  await prisma.calendarEvent.upsert({
    where: { id: "seed-event-registration" },
    update: {},
    create: {
      id: "seed-event-registration",
      semesterId: activeSemester.id,
      createdById: registrarUser.id,
      title: "Regular Course Registration Window",
      eventType: CalendarEventType.REGISTRATION,
      startDate: new Date("2026-09-01T00:00:00.000Z"),
      endDate: new Date("2026-10-15T23:59:59.000Z"),
    },
  });

  await prisma.notification.upsert({
    where: { id: "seed-notif-student2-hold" },
    update: {},
    create: {
      id: "seed-notif-student2-hold",
      userId: student2User.id,
      title: "Active Financial Hold",
      message: "You have an active financial hold. Please contact the Registrar office.",
      isRead: false,
    },
  });

  await prisma.activityLog.upsert({
    where: { id: "seed-log-init" },
    update: {},
    create: {
      id: "seed-log-init",
      actorId: adminUser.id,
      action: "SEED_INITIALIZED",
      entityType: "System",
      metadata: { semester: activeSemester.name },
    },
  });

  console.log("Seed completed successfully (idempotent).");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
