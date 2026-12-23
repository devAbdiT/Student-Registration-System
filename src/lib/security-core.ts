/**
 * Pure, DB-free security policy helpers shared by runtime code and unit tests.
 */

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

const COMMON_WEAK_PASSWORDS = new Set([
  "password123",
  "password123!",
  "1234567890",
  "qwerty12345",
  "admin12345",
  "jit1234567",
  "letmein123!",
  "welcome123!",
]);

export interface PasswordPolicyResult {
  valid: boolean;
  errors: string[];
}

/**
 * Checks production password strength rules:
 * - 10 to 128 characters
 * - At least one lowercase letter, uppercase letter, number, and symbol
 * - Not on the small common-password blocklist
 */
export function evaluatePasswordPolicy(password: string): PasswordPolicyResult {
  const errors: string[] = [];

  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    errors.push(`Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`);
  }
  if (!/[a-z]/.test(password)) {
    errors.push("Password must contain at least one lowercase letter.");
  }
  if (!/[A-Z]/.test(password)) {
    errors.push("Password must contain at least one uppercase letter.");
  }
  if (!/[0-9]/.test(password)) {
    errors.push("Password must contain at least one number.");
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push("Password must contain at least one special character.");
  }
  if (COMMON_WEAK_PASSWORDS.has(password.trim().toLowerCase())) {
    errors.push("This password is too common. Choose a stronger password.");
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Returns the lockout delay (in seconds) after N consecutive failed logins.
 * Uses growing delays so automated guessing slows down quickly:
 * - 1..4 failures: 0s (normal typo grace)
 * - 5: 30s, 6: 60s, 7: 120s, 8: 300s, 9: 600s, 10+: 900s (15 min cap)
 */
export function computeLockoutDelaySeconds(failedCount: number): number {
  if (failedCount < 5) return 0;
  if (failedCount === 5) return 30;
  if (failedCount === 6) return 60;
  if (failedCount === 7) return 120;
  if (failedCount === 8) return 300;
  if (failedCount === 9) return 600;
  return 900;
}

/**
 * Two-factor authentication (authenticator app) is mandatory for privileged
 * staff roles and optional for students and instructors.
 */
export function isTwoFactorRequiredForRole(role: string): boolean {
  return role === "ADMIN" || role === "REGISTRAR";
}

/**
 * Simple fixed-window evaluator used by tests and in-memory fallback.
 */
export function evaluateRateLimitWindow(params: {
  existingCount: number;
  existingResetAtMs: number | null;
  limit: number;
  windowMs: number;
  nowMs: number;
}): {
  allowed: boolean;
  nextCount: number;
  nextResetAtMs: number;
  remaining: number;
  retryAfterSeconds: number;
} {
  if (!params.existingResetAtMs || params.existingResetAtMs <= params.nowMs) {
    return {
      allowed: true,
      nextCount: 1,
      nextResetAtMs: params.nowMs + params.windowMs,
      remaining: Math.max(0, params.limit - 1),
      retryAfterSeconds: Math.ceil(params.windowMs / 1000),
    };
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((params.existingResetAtMs - params.nowMs) / 1000)
  );

  if (params.existingCount >= params.limit) {
    return {
      allowed: false,
      nextCount: params.existingCount,
      nextResetAtMs: params.existingResetAtMs,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  const nextCount = params.existingCount + 1;
  return {
    allowed: true,
    nextCount,
    nextResetAtMs: params.existingResetAtMs,
    remaining: Math.max(0, params.limit - nextCount),
    retryAfterSeconds,
  };
}
