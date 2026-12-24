import crypto from "node:crypto";

/**
 * Pure, DB-free assessment weighting, grade distribution, grade appeal state
 * machine, and verifiable transcript hashing helpers (Phase P5).
 */

export interface AssessmentComponentSpec {
  id: string;
  weight: number; // percentage, e.g. 20, 30, 50
  maxScore: number;
}

export function validateComponentWeights(
  components: Array<{ weight: number }>
): { valid: boolean; totalWeight: number } {
  const totalWeight = Math.round(
    components.reduce((sum, c) => sum + c.weight, 0) * 100
  ) / 100;
  return { valid: Math.abs(totalWeight - 100) < 0.01, totalWeight };
}

export function computeWeightedTotal(
  components: AssessmentComponentSpec[],
  scoresByComponentId: Record<string, number>
): number {
  let total = 0;
  for (const comp of components) {
    const raw = scoresByComponentId[comp.id] ?? 0;
    const bounded = Math.max(0, Math.min(comp.maxScore, raw));
    total += (bounded / comp.maxScore) * comp.weight;
  }
  return Math.round((total + Number.EPSILON) * 100) / 100;
}

export function computeGradeDistribution(
  entries: Array<{ letterGrade: string | null; numericScore: number | null; isPassing: boolean }>
): {
  total: number;
  passCount: number;
  passRatePercent: number;
  meanScore: number | null;
  countsByLetter: Record<string, number>;
} {
  const countsByLetter: Record<string, number> = {};
  let passCount = 0;
  let scoreSum = 0;
  let scoreCount = 0;

  for (const e of entries) {
    if (e.letterGrade) {
      const key = e.letterGrade.toUpperCase();
      countsByLetter[key] = (countsByLetter[key] ?? 0) + 1;
    }
    if (e.isPassing) passCount++;
    if (e.numericScore !== null && Number.isFinite(e.numericScore)) {
      scoreSum += e.numericScore;
      scoreCount++;
    }
  }

  const total = entries.length;
  return {
    total,
    passCount,
    passRatePercent:
      total === 0 ? 0 : Math.round(((passCount / total) * 100 + Number.EPSILON) * 10) / 10,
    meanScore:
      scoreCount === 0
        ? null
        : Math.round(((scoreSum / scoreCount) + Number.EPSILON) * 100) / 100,
    countsByLetter,
  };
}

export type AppealStatus =
  | "SUBMITTED"
  | "INSTRUCTOR_RESPONDED"
  | "APPROVED"
  | "REJECTED";

export type AppealTransitionAction =
  | "INSTRUCTOR_RESPOND"
  | "HEAD_APPROVE"
  | "HEAD_REJECT";

export function canSubmitAppeal(now: Date, deadlineAt: Date): boolean {
  return now.getTime() <= deadlineAt.getTime();
}

/**
 * Enforces grade appeal workflow order:
 * SUBMITTED -> INSTRUCTOR_RESPONDED -> APPROVED | REJECTED.
 * Department head cannot skip instructor response, and terminal states cannot change.
 */
export function resolveGradeAppealTransition(params: {
  currentStatus: AppealStatus;
  action: AppealTransitionAction;
}): { ok: true; nextStatus: AppealStatus } | { ok: false; reason: string } {
  const { currentStatus, action } = params;

  if (action === "INSTRUCTOR_RESPOND") {
    if (currentStatus !== "SUBMITTED") {
      return {
        ok: false,
        reason: `Appeal is ${currentStatus} and is not awaiting an instructor response.`,
      };
    }
    return { ok: true, nextStatus: "INSTRUCTOR_RESPONDED" };
  }

  if (currentStatus === "SUBMITTED") {
    return {
      ok: false,
      reason: "Instructor response is required before department head decision.",
    };
  }
  if (currentStatus !== "INSTRUCTOR_RESPONDED") {
    return {
      ok: false,
      reason: `Appeal is already ${currentStatus} and cannot be modified.`,
    };
  }

  return {
    ok: true,
    nextStatus: action === "HEAD_APPROVE" ? "APPROVED" : "REJECTED",
  };
}

/**
 * Deterministic SHA-256 fingerprint of a student's published grade snapshot.
 * If ANY grade is changed after transcript issuance, the live hash will differ
 * from `IssuedTranscript.contentHash`, flagging the transcript on verification.
 */
export function computeTranscriptContentHash(params: {
  studentId: string;
  cgpa: number;
  courses: Array<{
    semesterName: string;
    courseCode: string;
    credits: number;
    letterGrade: string;
    gradePoints: number;
  }>;
}): string {
  const sortedCourses = [...params.courses].sort((a, b) =>
    `${a.semesterName}|${a.courseCode}`.localeCompare(
      `${b.semesterName}|${b.courseCode}`
    )
  );
  const canonical = JSON.stringify({
    studentId: params.studentId,
    cgpa: Number(params.cgpa.toFixed(2)),
    courses: sortedCourses,
  });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function generateTranscriptSerial(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `JIT-TR-${year}-${suffix}`;
}
