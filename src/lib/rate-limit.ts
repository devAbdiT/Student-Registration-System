import { prisma } from "@/lib/prisma";
import {
  computeLockoutDelaySeconds,
  evaluateRateLimitWindow,
} from "@/lib/security-core";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const globalForRateLimit = globalThis as unknown as {
  rateLimitStore?: Map<string, { count: number; resetAt: number }>;
};
const memoryStore =
  globalForRateLimit.rateLimitStore ??
  new Map<string, { count: number; resetAt: number }>();
globalForRateLimit.rateLimitStore = memoryStore;

/**
 * In-memory rate limiter (kept as fallback for DB outages and unit tests).
 */
export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): RateLimitResult {
  const now = Date.now();
  const existing = memoryStore.get(params.key);
  const res = evaluateRateLimitWindow({
    existingCount: existing?.count ?? 0,
    existingResetAtMs: existing?.resetAt ?? null,
    limit: params.limit,
    windowMs: params.windowMs,
    nowMs: now,
  });
  memoryStore.set(params.key, {
    count: res.nextCount,
    resetAt: res.nextResetAtMs,
  });
  return {
    allowed: res.allowed,
    remaining: res.remaining,
    retryAfterSeconds: res.retryAfterSeconds,
  };
}

/**
 * Shared PostgreSQL-backed rate limiter so limits work across multiple server
 * instances without needing a separate Redis service.
 */
export async function checkSharedRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<RateLimitResult> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + params.windowMs);

  try {
    const rows = await prisma.$queryRaw<
      Array<{ count: number; resetAt: Date }>
    >`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt", "updatedAt")
      VALUES (${params.key}, 1, ${nextReset}, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1
          ELSE "RateLimitBucket"."count" + 1
        END,
        "resetAt" = CASE
          WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${nextReset}
          ELSE "RateLimitBucket"."resetAt"
        END,
        "updatedAt" = ${now}
      RETURNING "count", "resetAt"
    `;

    const row = rows[0];
    if (!row) {
      return checkRateLimit(params);
    }

    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((new Date(row.resetAt).getTime() - now.getTime()) / 1000)
    );
    const allowed = row.count <= params.limit;

    return {
      allowed,
      remaining: Math.max(0, params.limit - row.count),
      retryAfterSeconds,
    };
  } catch {
    // Graceful fallback so a temporary limiter error does not take down the app
    return checkRateLimit(params);
  }
}

export async function getLoginLockoutStatus(email: string): Promise<{
  locked: boolean;
  retryAfterSeconds: number;
}> {
  const normalized = email.trim().toLowerCase();
  const record = await prisma.loginLockout.findUnique({
    where: { email: normalized },
    select: { lockedUntil: true },
  });

  if (!record?.lockedUntil) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  const remainingMs = record.lockedUntil.getTime() - Date.now();
  if (remainingMs <= 0) {
    return { locked: false, retryAfterSeconds: 0 };
  }

  return {
    locked: true,
    retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
  };
}

export async function recordFailedLogin(email: string): Promise<{
  failedCount: number;
  lockoutSeconds: number;
}> {
  const normalized = email.trim().toLowerCase();
  const now = new Date();

  const existing = await prisma.loginLockout.findUnique({
    where: { email: normalized },
    select: { failedCount: true },
  });

  const failedCount = (existing?.failedCount ?? 0) + 1;
  const lockoutSeconds = computeLockoutDelaySeconds(failedCount);
  const lockedUntil =
    lockoutSeconds > 0 ? new Date(now.getTime() + lockoutSeconds * 1000) : null;

  await prisma.loginLockout.upsert({
    where: { email: normalized },
    update: { failedCount, lockedUntil, lastFailedAt: now },
    create: {
      email: normalized,
      failedCount,
      lockedUntil,
      lastFailedAt: now,
    },
  });

  return { failedCount, lockoutSeconds };
}

export async function clearLoginLockout(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  await prisma.loginLockout.deleteMany({
    where: { email: normalized },
  });
}

export function getClientIpFromHeaders(reqHeaders: Headers): string {
  const forwarded = reqHeaders.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return reqHeaders.get("x-real-ip")?.trim() || "unknown";
}
