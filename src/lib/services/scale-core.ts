import crypto from "node:crypto";

/**
 * Pure, DB-free scale & load-smoothing helpers for Phase P9:
 * - Staggered registration windows (by year level or department)
 * - Order-independent idempotency keys for repeated registration clicks
 * - Explicit cache-safety guard (never cache private user data)
 */

export interface StaggeredWindowRule {
  yearLevel?: number;
  departmentCode?: string;
  openAt: Date;
  closeAt: Date;
}

export function checkStaggeredRegistrationWindow(params: {
  yearLevel: number;
  departmentCode: string;
  now: Date;
  rules: StaggeredWindowRule[];
}): { open: boolean; reason: string } {
  const matched = params.rules.find((r) => {
    const yearMatches = r.yearLevel === undefined || r.yearLevel === params.yearLevel;
    const deptMatches =
      r.departmentCode === undefined ||
      r.departmentCode.toUpperCase() === params.departmentCode.toUpperCase();
    return yearMatches && deptMatches;
  });

  if (!matched) {
    return { open: true, reason: "No staggered restriction applies." };
  }
  if (params.now.getTime() < matched.openAt.getTime()) {
    return {
      open: false,
      reason: `Your registration wave opens at ${matched.openAt.toISOString()}.`,
    };
  }
  if (params.now.getTime() > matched.closeAt.getTime()) {
    return {
      open: false,
      reason: `Your registration wave closed at ${matched.closeAt.toISOString()}.`,
    };
  }
  return { open: true, reason: "Inside your staggered registration window." };
}

/**
 * Deterministic key so double-clicking Confirm Registration with the same
 * offerings produces the exact same key regardless of selection order.
 */
export function buildRegistrationIdempotencyKey(params: {
  userId: string;
  semesterId: string;
  offeringIds: string[];
}): string {
  const sorted = [...new Set(params.offeringIds)].sort();
  const payload = `${params.userId}|${params.semesterId}|${sorted.join(",")}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

export function getCacheControlForScope(
  scope: "PUBLIC" | "USER_PRIVATE"
): string {
  if (scope === "PUBLIC") {
    return "public, s-maxage=60, stale-while-revalidate=300";
  }
  return "private, no-store";
}
