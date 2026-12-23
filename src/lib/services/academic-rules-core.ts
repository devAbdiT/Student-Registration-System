/**
 * Pure, DB-free academic rule engines for Phase P3.
 * Every policy threshold is passed in as configuration — never hard-coded.
 */

export type StandingStatus =
  | "GOOD_STANDING"
  | "WARNING"
  | "PROBATION"
  | "DISMISSAL";

export type ReplacementMode =
  | "LATEST_ATTEMPT"
  | "HIGHEST_GRADE"
  | "AVERAGE_ALL";

export interface ConfiguredGradeEntry {
  courseId: string;
  credits: number;
  gradePoints: number;
  countsInGpa: boolean;
  attemptTimestamp: number;
}

export interface GpaSummary {
  totalCredits: number;
  totalQualityPoints: number;
  gpa: number;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates GPA/CGPA driven by grade-band `countsInGpa` (excludes special
 * grades like I, W, NG) and the configured retake `replacementMode`.
 */
export function calculateConfiguredGpa(
  entries: ConfiguredGradeEntry[],
  replacementMode: ReplacementMode
): GpaSummary {
  const counted = entries.filter((e) => e.countsInGpa && e.credits > 0);
  if (counted.length === 0) {
    return { totalCredits: 0, totalQualityPoints: 0, gpa: 0 };
  }

  let effective: ConfiguredGradeEntry[];
  if (replacementMode === "AVERAGE_ALL") {
    effective = counted;
  } else {
    const byCourse = new Map<string, ConfiguredGradeEntry>();
    for (const entry of counted) {
      const existing = byCourse.get(entry.courseId);
      if (!existing) {
        byCourse.set(entry.courseId, entry);
        continue;
      }
      if (replacementMode === "LATEST_ATTEMPT") {
        if (entry.attemptTimestamp >= existing.attemptTimestamp) {
          byCourse.set(entry.courseId, entry);
        }
      } else {
        // HIGHEST_GRADE (ties broken by latest attempt)
        if (
          entry.gradePoints > existing.gradePoints ||
          (entry.gradePoints === existing.gradePoints &&
            entry.attemptTimestamp >= existing.attemptTimestamp)
        ) {
          byCourse.set(entry.courseId, entry);
        }
      }
    }
    effective = Array.from(byCourse.values());
  }

  let totalCredits = 0;
  let totalQualityPoints = 0;
  for (const item of effective) {
    totalCredits += item.credits;
    totalQualityPoints += item.credits * item.gradePoints;
  }

  return {
    totalCredits,
    totalQualityPoints: round2(totalQualityPoints),
    gpa: totalCredits === 0 ? 0 : round2(totalQualityPoints / totalCredits),
  };
}

export interface StandingPolicyConfig {
  goodStandingMinCgpa: number;
  warningMinCgpa: number;
  probationMinCgpa: number;
  maxConsecutiveProbation: number;
  autoCreateHoldOnProbation: boolean;
  autoCreateHoldOnDismissal: boolean;
}

export interface StandingEvaluationResult {
  standing: StandingStatus;
  consecutiveProbationCount: number;
  shouldAutoCreateHold: boolean;
  reason: string;
}

/**
 * Evaluates a student's academic standing from configured policy thresholds.
 */
export function evaluateAcademicStanding(params: {
  sgpa: number;
  cgpa: number;
  previousConsecutiveProbation: number;
  policy: StandingPolicyConfig;
}): StandingEvaluationResult {
  const { cgpa, previousConsecutiveProbation, policy } = params;

  if (cgpa >= policy.goodStandingMinCgpa) {
    return {
      standing: "GOOD_STANDING",
      consecutiveProbationCount: 0,
      shouldAutoCreateHold: false,
      reason: `CGPA ${cgpa.toFixed(2)} meets good standing threshold (>= ${policy.goodStandingMinCgpa.toFixed(2)}).`,
    };
  }

  if (cgpa >= policy.warningMinCgpa) {
    return {
      standing: "WARNING",
      consecutiveProbationCount: 0,
      shouldAutoCreateHold: false,
      reason: `CGPA ${cgpa.toFixed(2)} is in warning range (${policy.warningMinCgpa.toFixed(2)} - <${policy.goodStandingMinCgpa.toFixed(2)}).`,
    };
  }

  if (cgpa >= policy.probationMinCgpa) {
    const nextConsecutive = previousConsecutiveProbation + 1;
    if (nextConsecutive >= policy.maxConsecutiveProbation) {
      return {
        standing: "DISMISSAL",
        consecutiveProbationCount: nextConsecutive,
        shouldAutoCreateHold: policy.autoCreateHoldOnDismissal,
        reason: `Reached ${nextConsecutive} consecutive probation semesters (limit: ${policy.maxConsecutiveProbation}).`,
      };
    }
    return {
      standing: "PROBATION",
      consecutiveProbationCount: nextConsecutive,
      shouldAutoCreateHold: policy.autoCreateHoldOnProbation,
      reason: `CGPA ${cgpa.toFixed(2)} is in probation range (${policy.probationMinCgpa.toFixed(2)} - <${policy.warningMinCgpa.toFixed(2)}).`,
    };
  }

  return {
    standing: "DISMISSAL",
    consecutiveProbationCount: previousConsecutiveProbation + 1,
    shouldAutoCreateHold: policy.autoCreateHoldOnDismissal,
    reason: `CGPA ${cgpa.toFixed(2)} is below minimum probation threshold (< ${policy.probationMinCgpa.toFixed(2)}).`,
  };
}

/**
 * Checks whether a student can retake a course under the configured retake policy.
 */
export function canRetakeCourse(params: {
  previousLetters: string[];
  maxAttempts: number;
  eligibleLettersCsv: string;
}): { allowed: boolean; reason: string } {
  const attempts = params.previousLetters.length;
  if (attempts === 0) {
    return { allowed: true, reason: "First attempt." };
  }
  if (attempts >= params.maxAttempts) {
    return {
      allowed: false,
      reason: `Maximum attempts reached (${attempts}/${params.maxAttempts}).`,
    };
  }
  const eligible = new Set(
    params.eligibleLettersCsv
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
  );
  const latestLetter = params.previousLetters[attempts - 1].trim().toUpperCase();
  if (!eligible.has(latestLetter)) {
    return {
      allowed: false,
      reason: `Grade "${latestLetter}" is not eligible for retake (allowed: ${Array.from(eligible).join(", ")}).`,
    };
  }
  return { allowed: true, reason: `Retake eligible (${latestLetter}).` };
}

export interface AuditCurriculumCourse {
  courseId: string;
  code: string;
  title: string;
  credits: number;
  yearLevel: number;
  term: string;
  category: "REQUIRED" | "ELECTIVE";
}

export interface CourseEquivalencyPair {
  courseId: string;
  equivalentCourseId: string;
}

export type AuditStatus = "COMPLETED" | "IN_PROGRESS" | "REMAINING";

export interface DegreeAuditItem extends AuditCurriculumCourse {
  status: AuditStatus;
  satisfiedByEquivalent: boolean;
}

export interface DegreeAuditSummary {
  items: DegreeAuditItem[];
  completedCredits: number;
  inProgressCredits: number;
  remainingCredits: number;
  totalCurriculumCredits: number;
}

/**
 * Builds a student's degree audit, classifying each curriculum course as
 * COMPLETED, IN_PROGRESS, or REMAINING while honoring bidirectional equivalencies.
 */
export function computeDegreeAudit(params: {
  curriculumCourses: AuditCurriculumCourse[];
  passedCourseIds: Set<string>;
  inProgressCourseIds: Set<string>;
  equivalencies: CourseEquivalencyPair[];
}): DegreeAuditSummary {
  const eqMap = new Map<string, Set<string>>();
  for (const pair of params.equivalencies) {
    if (!eqMap.has(pair.courseId)) eqMap.set(pair.courseId, new Set());
    if (!eqMap.has(pair.equivalentCourseId)) eqMap.set(pair.equivalentCourseId, new Set());
    eqMap.get(pair.courseId)!.add(pair.equivalentCourseId);
    eqMap.get(pair.equivalentCourseId)!.add(pair.courseId);
  }

  let completedCredits = 0;
  let inProgressCredits = 0;
  let remainingCredits = 0;
  let totalCurriculumCredits = 0;

  const items: DegreeAuditItem[] = params.curriculumCourses.map((course) => {
    totalCurriculumCredits += course.credits;
    const equivalents = eqMap.get(course.courseId) ?? new Set<string>();

    if (params.passedCourseIds.has(course.courseId)) {
      completedCredits += course.credits;
      return { ...course, status: "COMPLETED", satisfiedByEquivalent: false };
    }
    if ([...equivalents].some((id) => params.passedCourseIds.has(id))) {
      completedCredits += course.credits;
      return { ...course, status: "COMPLETED", satisfiedByEquivalent: true };
    }
    if (
      params.inProgressCourseIds.has(course.courseId) ||
      [...equivalents].some((id) => params.inProgressCourseIds.has(id))
    ) {
      inProgressCredits += course.credits;
      return { ...course, status: "IN_PROGRESS", satisfiedByEquivalent: false };
    }
    remainingCredits += course.credits;
    return { ...course, status: "REMAINING", satisfiedByEquivalent: false };
  });

  return {
    items,
    completedCredits,
    inProgressCredits,
    remainingCredits,
    totalCurriculumCredits,
  };
}
