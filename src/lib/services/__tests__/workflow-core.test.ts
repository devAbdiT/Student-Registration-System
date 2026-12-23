import { describe, expect, it } from "vitest";
import {
  canPerformGradeSheetAction,
  getNextGradeSheetStatus,
  resolveAddDropTransition,
  selectNextEligibleWaitlistCandidate,
  type WaitlistCandidate,
} from "@/lib/services/workflow-core";

describe("waitlist ordering and eligibility", () => {
  it("picks the lowest-position eligible WAITING student", () => {
    const entries: WaitlistCandidate[] = [
      {
        id: "w3",
        studentId: "s3",
        position: 3,
        status: "WAITING",
        userStatus: "ACTIVE",
        hasBlockingHold: false,
      },
      {
        id: "w1",
        studentId: "s1",
        position: 1,
        status: "WAITING",
        userStatus: "ACTIVE",
        hasBlockingHold: false,
      },
      {
        id: "w2",
        studentId: "s2",
        position: 2,
        status: "WAITING",
        userStatus: "ACTIVE",
        hasBlockingHold: false,
      },
    ];

    expect(selectNextEligibleWaitlistCandidate(entries)?.id).toBe("w1");
  });

  it("skips inactive or blocked students and already-promoted entries", () => {
    const entries: WaitlistCandidate[] = [
      {
        id: "w1",
        studentId: "s1",
        position: 1,
        status: "PROMOTED",
        userStatus: "ACTIVE",
        hasBlockingHold: false,
      },
      {
        id: "w2",
        studentId: "s2",
        position: 2,
        status: "WAITING",
        userStatus: "DEACTIVATED",
        hasBlockingHold: false,
      },
      {
        id: "w3",
        studentId: "s3",
        position: 3,
        status: "WAITING",
        userStatus: "ACTIVE",
        hasBlockingHold: true,
      },
      {
        id: "w4",
        studentId: "s4",
        position: 4,
        status: "WAITING",
        userStatus: "ACTIVE",
        hasBlockingHold: false,
      },
    ];

    expect(selectNextEligibleWaitlistCandidate(entries)?.id).toBe("w4");
  });

  it("returns null when nobody is eligible", () => {
    expect(selectNextEligibleWaitlistCandidate([])).toBeNull();
  });
});

describe("add/drop two-level approval transitions", () => {
  it("moves PENDING_ADVISOR to PENDING_HEAD on advisor approve", () => {
    expect(
      resolveAddDropTransition({
        currentStatus: "PENDING_ADVISOR",
        stage: "ADVISOR",
        decision: "APPROVED",
      })
    ).toEqual({ ok: true, nextStatus: "PENDING_HEAD" });
  });

  it("moves PENDING_ADVISOR to REJECTED on advisor reject", () => {
    expect(
      resolveAddDropTransition({
        currentStatus: "PENDING_ADVISOR",
        stage: "ADVISOR",
        decision: "REJECTED",
      })
    ).toEqual({ ok: true, nextStatus: "REJECTED" });
  });

  it("prevents department head from skipping advisor approval", () => {
    const res = resolveAddDropTransition({
      currentStatus: "PENDING_ADVISOR",
      stage: "DEPARTMENT_HEAD",
      decision: "APPROVED",
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.reason).toContain("Advisor approval is required");
    }
  });

  it("allows department head to approve or reject PENDING_HEAD only", () => {
    expect(
      resolveAddDropTransition({
        currentStatus: "PENDING_HEAD",
        stage: "DEPARTMENT_HEAD",
        decision: "APPROVED",
      })
    ).toEqual({ ok: true, nextStatus: "APPROVED" });

    expect(
      resolveAddDropTransition({
        currentStatus: "PENDING_HEAD",
        stage: "DEPARTMENT_HEAD",
        decision: "REJECTED",
      })
    ).toEqual({ ok: true, nextStatus: "REJECTED" });

    expect(
      resolveAddDropTransition({
        currentStatus: "APPROVED",
        stage: "DEPARTMENT_HEAD",
        decision: "REJECTED",
      }).ok
    ).toBe(false);

    expect(
      resolveAddDropTransition({
        currentStatus: "REJECTED",
        stage: "ADVISOR",
        decision: "APPROVED",
      }).ok
    ).toBe(false);
  });
});

describe("grade sheet workflow state transitions", () => {
  it("allows full happy path DRAFT -> SUBMITTED -> APPROVED -> PUBLISHED", () => {
    expect(getNextGradeSheetStatus("DRAFT", "SUBMIT")).toBe("SUBMITTED");
    expect(getNextGradeSheetStatus("SUBMITTED", "APPROVE")).toBe("APPROVED");
    expect(getNextGradeSheetStatus("APPROVED", "PUBLISH")).toBe("PUBLISHED");
  });

  it("supports return-for-revision cycle SUBMITTED -> RETURNED -> SUBMITTED", () => {
    expect(getNextGradeSheetStatus("SUBMITTED", "RETURN")).toBe("RETURNED");
    expect(canPerformGradeSheetAction("RETURNED", "EDIT")).toBe(true);
    expect(getNextGradeSheetStatus("RETURNED", "SUBMIT")).toBe("SUBMITTED");
  });

  it("locks editing and blocks invalid transitions", () => {
    expect(canPerformGradeSheetAction("SUBMITTED", "EDIT")).toBe(false);
    expect(canPerformGradeSheetAction("APPROVED", "EDIT")).toBe(false);
    expect(canPerformGradeSheetAction("PUBLISHED", "EDIT")).toBe(false);
    expect(getNextGradeSheetStatus("DRAFT", "PUBLISH")).toBeNull();
    expect(getNextGradeSheetStatus("SUBMITTED", "PUBLISH")).toBeNull();
    expect(getNextGradeSheetStatus("PUBLISHED", "RETURN")).toBeNull();
  });
});
