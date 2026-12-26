import { NextResponse, type NextRequest } from "next/server";
import { logActivity, redactSensitiveMetadata } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { toCsv } from "@/lib/services/import-export-core";
import { getServerSession } from "@/lib/session";

/**
 * Exports redacted ActivityLog entries as CSV (opens cleanly in Excel).
 * Strictly restricted to ADMIN.
 */
export async function GET(request: NextRequest) {
  const user = await getServerSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const limit = await checkSharedRateLimit({
    key: `logs-export:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const q = request.nextUrl.searchParams.get("q")?.trim() || "";
  const logs = await prisma.activityLog.findMany({
    take: 2000,
    orderBy: { createdAt: "desc" },
    where: q
      ? {
          OR: [
            { action: { contains: q, mode: "insensitive" } },
            { entityType: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    select: {
      createdAt: true,
      action: true,
      entityType: true,
      entityId: true,
      ipAddress: true,
      actor: { select: { email: true } },
      metadata: true,
    },
  });

  const csv = toCsv(
    ["timestamp", "actorEmail", "action", "entityType", "entityId", "ipAddress", "metadata"],
    logs.map((l) => [
      l.createdAt.toISOString(),
      l.actor?.email ?? "system",
      l.action,
      l.entityType,
      l.entityId ?? "",
      l.ipAddress ?? "",
      l.metadata ? JSON.stringify(redactSensitiveMetadata(l.metadata)) : "",
    ])
  );

  await logActivity({
    actorId: user.id,
    action: "ACTIVITY_LOGS_EXPORTED",
    entityType: "ActivityLog",
    metadata: { rowCount: logs.length, filter: q || null },
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jit-activity-logs.csv"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
