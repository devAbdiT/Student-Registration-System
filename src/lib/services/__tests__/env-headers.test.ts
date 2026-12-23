import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseServerEnv } from "@/lib/env";
import { buildSecurityHeaders } from "@/lib/security-headers";

describe("parseServerEnv", () => {
  const validEnv = {
    DATABASE_URL: "postgresql://user:pass@localhost:5432/jit_srs",
    BETTER_AUTH_SECRET: "a".repeat(32),
    BETTER_AUTH_URL: "http://localhost:3000",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NODE_ENV: "test",
  };

  it("accepts a valid environment configuration", () => {
    const parsed = parseServerEnv(validEnv);
    assert.equal(parsed.DATABASE_URL, validEnv.DATABASE_URL);
    assert.equal(parsed.BETTER_AUTH_SECRET.length, 32);
  });

  it("fails clearly when BETTER_AUTH_SECRET is too short", () => {
    assert.throws(
      () => parseServerEnv({ ...validEnv, BETTER_AUTH_SECRET: "short" }),
      /BETTER_AUTH_SECRET must be at least 32 characters/
    );
  });

  it("fails clearly when DATABASE_URL is not postgres", () => {
    assert.throws(
      () => parseServerEnv({ ...validEnv, DATABASE_URL: "mysql://localhost/db" }),
      /DATABASE_URL must start with postgres/
    );
  });

  it("rejects invalid regex patterns in ID env vars", () => {
    assert.throws(
      () => parseServerEnv({ ...validEnv, STUDENT_ID_REGEX: "[unclosed" }),
      /valid regular expression/
    );
  });
});

describe("buildSecurityHeaders", () => {
  it("includes CSP, frame, nosniff, and referrer headers in production", () => {
    const headers = buildSecurityHeaders(true);
    const byKey = new Map(headers.map((h) => [h.key, h.value]));

    assert.equal(byKey.get("X-Frame-Options"), "DENY");
    assert.equal(byKey.get("X-Content-Type-Options"), "nosniff");
    assert.equal(
      byKey.get("Referrer-Policy"),
      "strict-origin-when-cross-origin"
    );
    assert.ok(byKey.get("Strict-Transport-Security")?.includes("max-age="));
    assert.ok(byKey.get("Content-Security-Policy")?.includes("frame-ancestors 'none'"));
    assert.ok(!byKey.get("Content-Security-Policy")?.includes("'unsafe-eval'"));
  });

  it("omits HSTS in development so localhost HTTP works", () => {
    const headers = buildSecurityHeaders(false);
    const byKey = new Map(headers.map((h) => [h.key, h.value]));
    assert.equal(byKey.get("Strict-Transport-Security"), undefined);
  });
});
