import { headers } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getClientIpFromHeaders } from "@/lib/rate-limit";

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

  await prisma.activityLog.create({
    data: {
      actorId: actorId ?? null,
      action,
      entityType,
      entityId: entityId ?? null,
      metadata,
      ipAddress: resolvedIp,
    },
  });
}
