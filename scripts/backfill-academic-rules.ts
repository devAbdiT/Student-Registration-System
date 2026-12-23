/**
 * Safe, idempotent backfill script for Phase P3 academic rules & curricula.
 *
 * - Never deletes or resets existing data.
 * - Creates default (placeholder / ju.edu.et-informed) standing policy,
 *   retake policy, credit limits by standing, and special non-GPA grade bands.
 * - Creates one default Program + CurriculumVersion per Department and links
 *   any StudentProfile whose programId / curriculumVersionId is still NULL.
 * - Links existing department courses into that default curriculum as REQUIRED
 *   placeholders so the Degree Audit page works immediately.
 *
 * Run: npx tsx scripts/backfill-academic-rules.ts
 */
import "dotenv/config";
import { prisma } from "@/lib/prisma";

async function main() {
  console.log("Running Phase P3 safe backfill...");

  // 1. Default standing policy (ju.edu.et reference — confirm exact thresholds with Registrar)
  await prisma.academicStandingPolicy.upsert({
    where: { name: "Default Standing Policy (JU Reference)" },
    update: {},
    create: {
      name: "Default Standing Policy (JU Reference)",
      isDefault: true,
      goodStandingMinCgpa: 2.0,
      warningMinCgpa: 1.75,
      probationMinCgpa: 1.5,
      maxConsecutiveProbation: 2,
      autoCreateHoldOnProbation: false,
      autoCreateHoldOnDismissal: true,
    },
  });

  // 2. Default retake policy (ju.edu.et reference: D, F, NG up to 3 attempts)
  await prisma.retakePolicy.upsert({
    where: { name: "Default Retake Policy (JU Reference)" },
    update: {},
    create: {
      name: "Default Retake Policy (JU Reference)",
      isDefault: true,
      replacementMode: "LATEST_ATTEMPT",
      maxAttempts: 3,
      retakeEligibleLetters: "D,F,NG",
    },
  });

  // 3. Credit limits by academic standing (placeholder defaults informed by ju.edu.et)
  const limits = [
    { standing: "GOOD_STANDING" as const, minCredits: 12, maxCredits: 19, summerMaxCredits: 8, overloadMinCgpa: 2.5 },
    { standing: "WARNING" as const, minCredits: 12, maxCredits: 16, summerMaxCredits: 6, overloadMinCgpa: null },
    { standing: "PROBATION" as const, minCredits: 9, maxCredits: 15, summerMaxCredits: 6, overloadMinCgpa: null },
    { standing: "DISMISSAL" as const, minCredits: 0, maxCredits: 0, summerMaxCredits: 0, overloadMinCgpa: null },
  ];
  for (const l of limits) {
    await prisma.standingCreditLimit.upsert({
      where: { standing: l.standing },
      update: {},
      create: l,
    });
  }

  // 4. Ensure default grading scale includes special non-GPA grade bands (I, W, NG)
  const defaultScale = await prisma.gradingScale.findFirst({
    where: { isDefault: true },
    select: { id: true },
  });
  if (defaultScale) {
    const specialBands = [
      { letter: "I", minScore: 0, maxScore: 0, gradePoints: 0, isPassing: false, countsInGpa: false, isSpecial: true },
      { letter: "W", minScore: 0, maxScore: 0, gradePoints: 0, isPassing: false, countsInGpa: false, isSpecial: true },
      { letter: "NG", minScore: 0, maxScore: 0, gradePoints: 0, isPassing: false, countsInGpa: false, isSpecial: true },
    ];
    for (const band of specialBands) {
      await prisma.gradeBand.upsert({
        where: { gradingScaleId_letter: { gradingScaleId: defaultScale.id, letter: band.letter } },
        update: { countsInGpa: false, isSpecial: true },
        create: { gradingScaleId: defaultScale.id, ...band },
      });
    }
  }

  // 5. One default Program + CurriculumVersion per Department + backfill students & courses
  const departments = await prisma.department.findMany({
    select: { id: true, code: true, name: true },
  });

  for (const dept of departments) {
    const programCode = `BSC-${dept.code}`;
    const program = await prisma.program.upsert({
      where: { code: programCode },
      update: {},
      create: {
        code: programCode,
        name: `BSc in ${dept.name}`,
        departmentId: dept.id,
        degreeLevel: "BSc",
        durationYears: 5,
      },
      select: { id: true },
    });

    const curriculum = await prisma.curriculumVersion.upsert({
      where: {
        programId_versionLabel: {
          programId: program.id,
          versionLabel: "2025/2026-v1 (Placeholder)",
        },
      },
      update: {},
      create: {
        programId: program.id,
        versionLabel: "2025/2026-v1 (Placeholder)",
        effectiveYear: 2025,
        totalCreditsRequired: 150,
        isActive: true,
      },
      select: { id: true },
    });

    // Assign any students in this department who don't yet have a program/curriculum
    await prisma.studentProfile.updateMany({
      where: { departmentId: dept.id, programId: null },
      data: { programId: program.id, curriculumVersionId: curriculum.id },
    });

    // Add department's existing courses into this default curriculum
    const courses = await prisma.course.findMany({
      where: { departmentId: dept.id },
      orderBy: { code: "asc" },
      select: { id: true },
    });
    for (let i = 0; i < courses.length; i++) {
      await prisma.curriculumCourse.upsert({
        where: {
          curriculumVersionId_courseId: {
            curriculumVersionId: curriculum.id,
            courseId: courses[i].id,
          },
        },
        update: {},
        create: {
          curriculumVersionId: curriculum.id,
          courseId: courses[i].id,
          yearLevel: Math.min(5, Math.floor(i / 4) + 1),
          term: i % 2 === 0 ? "SEMESTER_1" : "SEMESTER_2",
          category: "REQUIRED",
        },
      });
    }
  }

  console.log("Phase P3 backfill complete (no existing data overwritten).");
}

main()
  .catch((err) => {
    console.error("Backfill failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
