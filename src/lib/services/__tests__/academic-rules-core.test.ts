import { describe, expect, it } from "vitest";
import {
  calculateConfiguredGpa,
  canRetakeCourse,
  computeDegreeAudit,
  evaluateAcademicStanding,
  type ConfiguredGradeEntry,
  type StandingPolicyConfig,
} from "@/lib/services/academic-rules-core";

const DEFAULT_POLICY: StandingPolicyConfig = {
  goodStandingMinCgpa: 2.0,
  warningMinCgpa: 1.75,
  probationMinCgpa: 1.5,
  maxConsecutiveProbation: 2,
  autoCreateHoldOnProbation: false,
  autoCreateHoldOnDismissal: true,
};

describe("calculateConfiguredGpa (hand-calculated examples)", () => {
  // CS101 (3cr): first attempt D (1.0), retake B+ (3.5)
  // MATH101 (4cr): A (4.0)
  // HIST101 (2cr): W (special grade, countsInGpa = false)
  const entries: ConfiguredGradeEntry[] = [
    { courseId: "cs101", credits: 3, gradePoints: 1.0, countsInGpa: true, attemptTimestamp: 1 },
    { courseId: "math101", credits: 4, gradePoints: 4.0, countsInGpa: true, attemptTimestamp: 1 },
    { courseId: "hist101", credits: 2, gradePoints: 0.0, countsInGpa: false, attemptTimestamp: 1 },
    { courseId: "cs101", credits: 3, gradePoints: 3.5, countsInGpa: true, attemptTimestamp: 2 },
  ];

  it("excludes special grades (W/I/NG) and uses LATEST_ATTEMPT", () => {
    // Effective: CS101=3*3.5=10.5, MATH101=4*4.0=16.0 => 26.5 / 7 = 3.79
    const res = calculateConfiguredGpa(entries, "LATEST_ATTEMPT");
    expect(res).toEqual({ totalCredits: 7, totalQualityPoints: 26.5, gpa: 3.79 });
  });

  it("supports HIGHEST_GRADE even if retake scored lower", () => {
    const lowerRetake: ConfiguredGradeEntry[] = [
      { courseId: "cs101", credits: 3, gradePoints: 3.0, countsInGpa: true, attemptTimestamp: 1 },
      { courseId: "cs101", credits: 3, gradePoints: 2.0, countsInGpa: true, attemptTimestamp: 2 },
    ];
    expect(calculateConfiguredGpa(lowerRetake, "HIGHEST_GRADE").gpa).toBe(3.0);
    expect(calculateConfiguredGpa(lowerRetake, "LATEST_ATTEMPT").gpa).toBe(2.0);
  });

  it("supports AVERAGE_ALL across every counted attempt", () => {
    // All counted: 3*1.0 + 4*4.0 + 3*3.5 = 3 + 16 + 10.5 = 29.5 / 10 = 2.95
    const res = calculateConfiguredGpa(entries, "AVERAGE_ALL");
    expect(res).toEqual({ totalCredits: 10, totalQualityPoints: 29.5, gpa: 2.95 });
  });
});

describe("evaluateAcademicStanding", () => {
  it("returns GOOD_STANDING and resets consecutive probation counter", () => {
    const res = evaluateAcademicStanding({
      sgpa: 2.8,
      cgpa: 2.5,
      previousConsecutiveProbation: 1,
      policy: DEFAULT_POLICY,
    });
    expect(res.standing).toBe("GOOD_STANDING");
    expect(res.consecutiveProbationCount).toBe(0);
    expect(res.shouldAutoCreateHold).toBe(false);
  });

  it("returns WARNING between 1.75 and 1.99", () => {
    const res = evaluateAcademicStanding({
      sgpa: 1.8,
      cgpa: 1.85,
      previousConsecutiveProbation: 0,
      policy: DEFAULT_POLICY,
    });
    expect(res.standing).toBe("WARNING");
    expect(res.shouldAutoCreateHold).toBe(false);
  });

  it("returns PROBATION on first probation semester, then DISMISSAL on second", () => {
    const first = evaluateAcademicStanding({
      sgpa: 1.6,
      cgpa: 1.6,
      previousConsecutiveProbation: 0,
      policy: DEFAULT_POLICY,
    });
    expect(first.standing).toBe("PROBATION");
    expect(first.consecutiveProbationCount).toBe(1);
    expect(first.shouldAutoCreateHold).toBe(false);

    const second = evaluateAcademicStanding({
      sgpa: 1.6,
      cgpa: 1.6,
      previousConsecutiveProbation: 1,
      policy: DEFAULT_POLICY,
    });
    expect(second.standing).toBe("DISMISSAL");
    expect(second.consecutiveProbationCount).toBe(2);
    expect(second.shouldAutoCreateHold).toBe(true);
  });

  it("returns DISMISSAL immediately below probationMinCgpa", () => {
    const res = evaluateAcademicStanding({
      sgpa: 1.1,
      cgpa: 1.2,
      previousConsecutiveProbation: 0,
      policy: DEFAULT_POLICY,
    });
    expect(res.standing).toBe("DISMISSAL");
    expect(res.shouldAutoCreateHold).toBe(true);
  });
});

describe("canRetakeCourse", () => {
  it("enforces maxAttempts and eligible letter grades", () => {
    expect(
      canRetakeCourse({
        previousLetters: ["F"],
        maxAttempts: 3,
        eligibleLettersCsv: "D,F,NG",
      }).allowed
    ).toBe(true);

    expect(
      canRetakeCourse({
        previousLetters: ["F", "D", "F"],
        maxAttempts: 3,
        eligibleLettersCsv: "D,F,NG",
      }).allowed
    ).toBe(false);

    expect(
      canRetakeCourse({
        previousLetters: ["B"],
        maxAttempts: 3,
        eligibleLettersCsv: "D,F,NG",
      }).allowed
    ).toBe(false);
  });
});

describe("computeDegreeAudit", () => {
  it("classifies COMPLETED (including equivalencies), IN_PROGRESS, and REMAINING", () => {
    const summary = computeDegreeAudit({
      curriculumCourses: [
        { courseId: "cs101", code: "CS101", title: "Intro", credits: 3, yearLevel: 1, term: "SEMESTER_1", category: "REQUIRED" },
        { courseId: "cs102", code: "CS102", title: "OOP", credits: 3, yearLevel: 1, term: "SEMESTER_2", category: "REQUIRED" },
        { courseId: "math101", code: "MATH101", title: "Calc", credits: 4, yearLevel: 1, term: "SEMESTER_1", category: "REQUIRED" },
        { courseId: "elec1", code: "SE401", title: "Elective", credits: 3, yearLevel: 4, term: "SEMESTER_1", category: "ELECTIVE" },
      ],
      passedCourseIds: new Set(["cs101", "legacy-math"]),
      inProgressCourseIds: new Set(["cs102"]),
      equivalencies: [{ courseId: "math101", equivalentCourseId: "legacy-math" }],
    });

    expect(summary.completedCredits).toBe(7); // cs101 + math101 via legacy-math
    expect(summary.inProgressCredits).toBe(3); // cs102
    expect(summary.remainingCredits).toBe(3); // elec1
    expect(summary.items.find((i) => i.courseId === "math101")?.satisfiedByEquivalent).toBe(true);
    expect(summary.items.find((i) => i.courseId === "cs102")?.status).toBe("IN_PROGRESS");
    expect(summary.items.find((i) => i.courseId === "elec1")?.status).toBe("REMAINING");
  });
});
