import { describe, expect, it } from "vitest";
import {
  buildRetentionCutoffDate,
  canRemoveAdmin,
  isDelegationActive,
  planSemesterRollover,
} from "@/lib/services/admin-tools-core";

describe("acting delegation active window", () => {
  it("allows delegation only when active and inside [startsAt, endsAt]", () => {
    const delegation = {
      isActive: true,
      startsAt: new Date("2026-12-01T00:00:00Z"),
      endsAt: new Date("2026-12-31T23:59:59Z"),
    };
    expect(isDelegationActive(delegation, new Date("2026-12-15T12:00:00Z"))).toBe(true);
    expect(isDelegationActive(delegation, new Date("2026-11-30T23:59:59Z"))).toBe(false);
    expect(isDelegationActive(delegation, new Date("2027-01-01T00:00:00Z"))).toBe(false);
    expect(
      isDelegationActive({ ...delegation, isActive: false }, new Date("2026-12-15T12:00:00Z"))
    ).toBe(false);
  });
});

describe("last administrator guard", () => {
  it("blocks removing the last active administrator", () => {
    expect(canRemoveAdmin({ activeAdminCount: 1, targetIsActiveAdmin: true }).allowed).toBe(false);
    expect(canRemoveAdmin({ activeAdminCount: 2, targetIsActiveAdmin: true }).allowed).toBe(true);
    expect(canRemoveAdmin({ activeAdminCount: 1, targetIsActiveAdmin: false }).allowed).toBe(true);
  });
});

describe("semester rollover dry-run planner", () => {
  it("warns and blocks execution when unpublished grade sheets exist without mutating input", () => {
    const snapshot = {
      unpublishedGradeSheets: 3,
      eligibleStudentsForPromotion: 120,
      activeHoldsToCarryOver: 5,
    };
    const before = { ...snapshot };
    const plan = planSemesterRollover(snapshot);

    expect(snapshot).toEqual(before);
    expect(plan.canExecute).toBe(false);
    expect(plan.warnings).toHaveLength(2);
    expect(plan.promotedStudents).toBe(120);
    expect(plan.carriedOverHolds).toBe(5);
  });

  it("allows execution when all grade sheets are published", () => {
    const plan = planSemesterRollover({
      unpublishedGradeSheets: 0,
      eligibleStudentsForPromotion: 80,
      activeHoldsToCarryOver: 2,
    });
    expect(plan.canExecute).toBe(true);
    expect(plan.warnings).toHaveLength(1);
  });
});

describe("retention cutoff date", () => {
  it("subtracts retention years accurately", () => {
    const cutoff = buildRetentionCutoffDate({
      now: new Date("2026-12-27T00:00:00Z"),
      retentionYears: 7,
    });
    expect(cutoff.getUTCFullYear()).toBe(2019);
  });
});
