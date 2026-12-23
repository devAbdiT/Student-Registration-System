import type { UserRole } from "@/generated/prisma/client";

/**
 * Pure, DB-free authorization rules so unit tests can prove every wrong role
 * and wrong owner (including ID tampering) is refused without a live database.
 */

export function hasAllowedRole(
  userRole: UserRole,
  allowed: UserRole | UserRole[]
): boolean {
  const allowedRoles = Array.isArray(allowed) ? allowed : [allowed];
  return allowedRoles.includes(userRole);
}

export function canAccessOwnRecord(
  actor: { id: string; role: UserRole },
  targetUserId: string
): boolean {
  return (
    actor.id === targetUserId ||
    actor.role === "ADMIN" ||
    actor.role === "REGISTRAR"
  );
}

/**
 * Strict self-only rule (even ADMIN/REGISTRAR cannot revoke or alter another
 * user's personal session via the self-service Security page).
 */
export function canManageOwnSession(
  actorId: string,
  sessionOwnerId: string
): boolean {
  return actorId === sessionOwnerId;
}

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|cookie|credential/i;

/**
 * Recursively redacts sensitive keys before ActivityLog writes or reads.
 */
export function redactSensitiveMetadata(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveMetadata(item));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactSensitiveMetadata(val);
      }
    }
    return out;
  }
  return value;
}
