import { describe, expect, it } from "vitest";
import {
  canSubmitAppeal,
  computeGradeDistribution,
  computeTranscriptContentHash,
  computeWeightedTotal,
  resolveGradeAppealTransition,
  validateComponentWeights,
} from "@/lib/services/assessments-core";

describe("assessment weighting", () => {
  it("validates weights sum to 100%", () => {
    expect(validateComponentWeights([{ weight: 20 }, { weight: 30 }, { weight: 50 }])).toEqual({
      valid: true,
      totalWeight: 100,
    });
    expect(validateComponentWeights([{ weight: 20 }, { weight: 30 }]).valid).toBe(false);
  });

  it("computes weighted total accurately from mixed maxScores", () => {
    const components = [
      { id: "quiz", weight: 20, maxScore: 10 }, // 8/10 -> 16
      { id: "mid", weight: 30, maxScore: 30 }, // 24/30 -> 24
      { id: "final", weight: 50, maxScore: 50 }, // 40/50 -> 40
    ];
    expect(computeWeightedTotal(components, { quiz: 8, mid: 24, final: 40 })).toBe(80);
  });
});

describe("grade distribution statistics", () => {
  it("computes counts by letter, mean score, and pass rate", () => {
    const dist = computeGradeDistribution([
      { letterGrade: "A", numericScore: 90, isPassing: true },
      { letterGrade: "B", numericScore: 72, isPassing: true },
      { letterGrade: "F", numericScore: 30, isPassing: false },
      { letterGrade: "A", numericScore: 88, isPassing: true },
    ]);
    expect(dist.total).toBe(4);
    expect(dist.passCount).toBe(3);
    expect(dist.passRatePercent).toBe(75);
    expect(dist.meanScore).toBe(70);
    expect(dist.countsByLetter).toEqual({ A: 2, B: 1, F: 1 });
  });
});

describe("grade appeal workflow", () => {
  it("checks appeal submission deadline", () => {
    const deadline = new Date("2026-12-30T00:00:00Z");
    expect(canSubmitAppeal(new Date("2026-12-29T23:59:59Z"), deadline)).toBe(true);
    expect(canSubmitAppeal(new Date("2026-12-30T00:00:01Z"), deadline)).toBe(false);
  });

  it("enforces SUBMITTED -> INSTRUCTOR_RESPONDED -> APPROVED/REJECTED", () => {
    expect(
      resolveGradeAppealTransition({
        currentStatus: "SUBMITTED",
        action: "HEAD_APPROVE",
      }).ok
    ).toBe(false);

    expect(
      resolveGradeAppealTransition({
        currentStatus: "SUBMITTED",
        action: "INSTRUCTOR_RESPOND",
      })
    ).toEqual({ ok: true, nextStatus: "INSTRUCTOR_RESPONDED" });

    expect(
      resolveGradeAppealTransition({
        currentStatus: "INSTRUCTOR_RESPONDED",
        action: "HEAD_APPROVE",
      })
    ).toEqual({ ok: true, nextStatus: "APPROVED" });

    expect(
      resolveGradeAppealTransition({
        currentStatus: "INSTRUCTOR_RESPONDED",
        action: "HEAD_REJECT",
      })
    ).toEqual({ ok: true, nextStatus: "REJECTED" });

    expect(
      resolveGradeAppealTransition({
        currentStatus: "APPROVED",
        action: "HEAD_REJECT",
      }).ok
    ).toBe(false);
  });
});

describe("transcript verification content hash", () => {
  it("changes hash immediately if any grade is modified after issue", () => {
    const base = {
      studentId: "stu-1",
      cgpa: 3.5,
      courses: [
        {
          semesterName: "Sem 1",
          courseCode: "CS101",
          credits: 3,
          letterGrade: "A",
          gradePoints: 4.0,
        },
        {
          semesterName: "Sem 1",
          courseCode: "MATH101",
          credits: 3,
          letterGrade: "B",
          gradePoints: 3.0,
        },
      ],
    };

    const original = computeTranscriptContentHash(base);
    const reordered = computeTranscriptContentHash({
      ...base,
      courses: [...base.courses].reverse(),
    });
    const tampered = computeTranscriptContentHash({
      ...base,
      cgpa: 3.67,
      courses: [
        base.courses[0],
        { ...base.courses[1], letterGrade: "B+", gradePoints: 3.33 },
      ],
    });

    expect(reordered).toBe(original);
    expect(tampered).not.toBe(original);
  });
});
