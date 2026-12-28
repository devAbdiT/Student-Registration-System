import { describe, expect, it } from "vitest";
import {
  buildRegistrationIdempotencyKey,
  checkStaggeredRegistrationWindow,
  getCacheControlForScope,
} from "@/lib/services/scale-core";

describe("staggered registration windows", () => {
  const rules = [
    {
      yearLevel: 5,
      openAt: new Date("2027-01-10T06:00:00Z"),
      closeAt: new Date("2027-01-12T18:00:00Z"),
    },
    {
      yearLevel: 1,
      openAt: new Date("2027-01-11T06:00:00Z"),
      closeAt: new Date("2027-01-12T18:00:00Z"),
    },
  ];

  it("opens Year 5 earlier than Year 1 to smooth peak load", () => {
    const dayOneMorning = new Date("2027-01-10T08:00:00Z");
    expect(
      checkStaggeredRegistrationWindow({
        yearLevel: 5,
        departmentCode: "CS",
        now: dayOneMorning,
        rules,
      }).open
    ).toBe(true);

    expect(
      checkStaggeredRegistrationWindow({
        yearLevel: 1,
        departmentCode: "CS",
        now: dayOneMorning,
        rules,
      }).open
    ).toBe(false);
  });

  it("closes after closeAt and allows unrestricted students when no rule matches", () => {
    expect(
      checkStaggeredRegistrationWindow({
        yearLevel: 5,
        departmentCode: "CS",
        now: new Date("2027-01-13T00:00:00Z"),
        rules,
      }).open
    ).toBe(false);

    expect(
      checkStaggeredRegistrationWindow({
        yearLevel: 3,
        departmentCode: "CS",
        now: new Date("2027-01-10T08:00:00Z"),
        rules,
      }).open
    ).toBe(true);
  });
});

describe("registration idempotency key", () => {
  it("ignores duplicates and ordering so double-clicks map to one key", () => {
    const k1 = buildRegistrationIdempotencyKey({
      userId: "u1",
      semesterId: "sem1",
      offeringIds: ["off-2", "off-1", "off-2"],
    });
    const k2 = buildRegistrationIdempotencyKey({
      userId: "u1",
      semesterId: "sem1",
      offeringIds: ["off-1", "off-2"],
    });
    expect(k1).toBe(k2);
  });
});

describe("cache safety policy", () => {
  it("never allows shared caching of private user data", () => {
    expect(getCacheControlForScope("PUBLIC")).toContain("public");
    expect(getCacheControlForScope("USER_PRIVATE")).toBe("private, no-store");
  });
});
