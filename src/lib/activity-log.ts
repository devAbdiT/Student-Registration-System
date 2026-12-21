import { headers } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getClientIpFromHeaders } from "@/lib/rate-limit";

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|authorization|cookie|credential/i;

/**
 * Recursively redacts sensitive keys so passwords, tokens, and secrets are
 * never written to or displayed from ActivityLog metadata.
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

interface LogActivityParams {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

/**
 * Appends an immutable audit entry to ActivityLog for sensitive actions.
 */
export async function logActivity({
  actorId,
  action,
  entityType,
  entityId,
  metadata,
  ipAddress,
}: LogActivityParams): Promise<void> {
  let resolvedIp = ipAddress ?? null;
  if (!resolvedIp) {
    try {
      const reqHeaders = await headers();
      resolvedIp = getClientIpFromHeaders(reqHeaders);
    } catch {
      resolvedIp = null;
    }
  }

  const sanitized =
    metadata !== undefined
      ? (redactSensitiveMetadata(metadata) as Prisma.InputJsonValue)
      : undefined;

  await prisma.activityLog.create({
    data: {
      actorId: actorId ?? null,
      action,
      entityType,
      entityId: entityId ?? null,
      metadata: sanitized,
      ipAddress: resolvedIp,
    },
  });
}
