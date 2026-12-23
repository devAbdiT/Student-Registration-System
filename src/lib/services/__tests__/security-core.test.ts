import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeLockoutDelaySeconds,
  evaluatePasswordPolicy,
  evaluateRateLimitWindow,
  isTwoFactorRequiredForRole,
} from "@/lib/security-core";

describe("password policy", () => {
  it("accepts a strong password", () => {
    const res = evaluatePasswordPolicy("Jit@2026!Secure");
    assert.equal(res.valid, true);
    assert.deepEqual(res.errors, []);
  });

  it("rejects short or weak passwords with clear messages", () => {
    const shortRes = evaluatePasswordPolicy("Ab1!");
    assert.equal(shortRes.valid, false);
    assert.ok(shortRes.errors.some((e) => e.includes("at least 10")));

    const noSymbol = evaluatePasswordPolicy("Abcdefgh123");
    assert.equal(noSymbol.valid, false);
    assert.ok(noSymbol.errors.some((e) => e.includes("special character")));

    const common = evaluatePasswordPolicy("Password123!");
    assert.equal(common.valid, false);
    assert.ok(common.errors.some((e) => e.includes("too common")));
  });
});

describe("login lockout backoff", () => {
  it("allows 4 typos before applying growing delays", () => {
    assert.equal(computeLockoutDelaySeconds(1), 0);
    assert.equal(computeLockoutDelaySeconds(4), 0);
    assert.equal(computeLockoutDelaySeconds(5), 30);
    assert.equal(computeLockoutDelaySeconds(6), 60);
    assert.equal(computeLockoutDelaySeconds(7), 120);
    assert.equal(computeLockoutDelaySeconds(8), 300);
    assert.equal(computeLockoutDelaySeconds(9), 600);
    assert.equal(computeLockoutDelaySeconds(15), 900);
  });
});

describe("two-factor requirement by role", () => {
  it("requires 2FA for ADMIN and REGISTRAR only", () => {
    assert.equal(isTwoFactorRequiredForRole("ADMIN"), true);
    assert.equal(isTwoFactorRequiredForRole("REGISTRAR"), true);
    assert.equal(isTwoFactorRequiredForRole("INSTRUCTOR"), false);
    assert.equal(isTwoFactorRequiredForRole("STUDENT"), false);
  });
});

describe("rate limit window evaluator", () => {
  it("blocks requests over the limit and resets after window expiry", () => {
    const start = 1_000_000;
    const w1 = evaluateRateLimitWindow({
      existingCount: 0,
      existingResetAtMs: null,
      limit: 2,
      windowMs: 60_000,
      nowMs: start,
    });
    assert.equal(w1.allowed, true);
    assert.equal(w1.nextCount, 1);

    const w2 = evaluateRateLimitWindow({
      existingCount: w1.nextCount,
      existingResetAtMs: w1.nextResetAtMs,
      limit: 2,
      windowMs: 60_000,
      nowMs: start + 1_000,
    });
    assert.equal(w2.allowed, true);
    assert.equal(w2.nextCount, 2);

    const w3 = evaluateRateLimitWindow({
      existingCount: w2.nextCount,
      existingResetAtMs: w2.nextResetAtMs,
      limit: 2,
      windowMs: 60_000,
      nowMs: start + 2_000,
    });
    assert.equal(w3.allowed, false);
    assert.equal(w3.remaining, 0);

    const afterReset = evaluateRateLimitWindow({
      existingCount: w3.nextCount,
      existingResetAtMs: w3.nextResetAtMs,
      limit: 2,
      windowMs: 60_000,
      nowMs: start + 61_000,
    });
    assert.equal(afterReset.allowed, true);
    assert.equal(afterReset.nextCount, 1);
  });
});
