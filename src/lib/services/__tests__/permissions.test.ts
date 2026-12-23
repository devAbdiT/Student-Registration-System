import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  canAccessOwnRecord,
  canManageOwnSession,
  hasAllowedRole,
  redactSensitiveMetadata,
} from "@/lib/permissions-core";

describe("role authorization rules", () => {
  it("refuses students and instructors on admin-only actions", () => {
    assert.equal(hasAllowedRole("ADMIN", "ADMIN"), true);
    assert.equal(hasAllowedRole("REGISTRAR", "ADMIN"), false);
    assert.equal(hasAllowedRole("INSTRUCTOR", "ADMIN"), false);
    assert.equal(hasAllowedRole("STUDENT", "ADMIN"), false);
  });

  it("refuses students and instructors on registrar/admin actions", () => {
    assert.equal(hasAllowedRole("ADMIN", ["REGISTRAR", "ADMIN"]), true);
    assert.equal(hasAllowedRole("REGISTRAR", ["REGISTRAR", "ADMIN"]), true);
    assert.equal(hasAllowedRole("INSTRUCTOR", ["REGISTRAR", "ADMIN"]), false);
    assert.equal(hasAllowedRole("STUDENT", ["REGISTRAR", "ADMIN"]), false);
  });

  it("refuses non-students on student-only registration actions", () => {
    assert.equal(hasAllowedRole("STUDENT", "STUDENT"), true);
    assert.equal(hasAllowedRole("INSTRUCTOR", "STUDENT"), false);
    assert.equal(hasAllowedRole("REGISTRAR", "STUDENT"), false);
    assert.equal(hasAllowedRole("ADMIN", "STUDENT"), false);
  });
});

describe("ownership and ID-tampering checks", () => {
  it("blocks a student from accessing another student's record by changing the ID", () => {
    assert.equal(
      canAccessOwnRecord({ id: "student-a", role: "STUDENT" }, "student-a"),
      true
    );
    assert.equal(
      canAccessOwnRecord({ id: "student-a", role: "STUDENT" }, "student-b"),
      false
    );
  });

  it("allows ADMIN and REGISTRAR to read records while blocking unrelated instructors", () => {
    assert.equal(
      canAccessOwnRecord({ id: "admin-1", role: "ADMIN" }, "student-b"),
      true
    );
    assert.equal(
      canAccessOwnRecord({ id: "reg-1", role: "REGISTRAR" }, "student-b"),
      true
    );
    assert.equal(
      canAccessOwnRecord({ id: "inst-1", role: "INSTRUCTOR" }, "student-b"),
      false
    );
  });

  it("strictly blocks revoking another user's session by tampering with session owner ID", () => {
    assert.equal(canManageOwnSession("user-1", "user-1"), true);
    assert.equal(canManageOwnSession("user-1", "user-2"), false);
  });
});

describe("ActivityLog metadata secret redaction", () => {
  it("recursively redacts passwords, tokens, secrets, cookies, and auth headers", () => {
    const cleaned = redactSensitiveMetadata({
      action: "LOGIN",
      password: "SuperSecretPassword1!",
      nested: {
        accessToken: "tok_123",
        clientSecret: "sec_456",
        authorization: "Bearer xyz",
        cookie: "session=abc",
        credential: "cred",
        safeField: "CS101",
      },
      items: [{ refreshToken: "ref_789", course: "MATH101" }],
    }) as Record<string, unknown>;

    assert.equal(cleaned.password, "[REDACTED]");
    assert.equal(cleaned.action, "LOGIN");
    const nested = cleaned.nested as Record<string, unknown>;
    assert.equal(nested.accessToken, "[REDACTED]");
    assert.equal(nested.clientSecret, "[REDACTED]");
    assert.equal(nested.authorization, "[REDACTED]");
    assert.equal(nested.cookie, "[REDACTED]");
    assert.equal(nested.credential, "[REDACTED]");
    assert.equal(nested.safeField, "CS101");
    const items = cleaned.items as Array<Record<string, unknown>>;
    assert.equal(items[0].refreshToken, "[REDACTED]");
    assert.equal(items[0].course, "MATH101");
  });
});
