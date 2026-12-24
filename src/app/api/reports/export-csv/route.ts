import { NextResponse, type NextRequest } from "next/server";
import { logActivity } from "@/lib/activity-log";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getServerSession } from "@/lib/session";
import { toCsv } from "@/lib/services/import-export-core";
import { getReportTableData, isReportType } from "@/lib/services/reports";

/**
 * Exports filtered reports as formula-injection-safe CSV (opens cleanly in Excel).
 * Restricted to ADMIN and REGISTRAR; logged as REPORT_EXPORTED_CSV.
 */
export async function GET(request: NextRequest) {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "ADMIN" && user.role !== "REGISTRAR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const limit = await checkSharedRateLimit({
    key: `csv-export:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many export requests. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const sp = request.nextUrl.searchParams;
  const rawType = sp.get("type") ?? "registered-students";
  if (!isReportType(rawType)) {
    return NextResponse.json({ error: "Invalid report type." }, { status: 400 });
  }

  const data = await getReportTableData({
    type: rawType,
    semesterId: sp.get("semesterId") || undefined,
    departmentId: sp.get("departmentId") || undefined,
    page: 1,
    pageSize: 5000,
  });

  const csv = toCsv(data.headers, data.rows);

  await logActivity({
    actorId: user.id,
    action: "REPORT_EXPORTED_CSV",
    entityType: "Report",
    metadata: { type: rawType, rowCount: data.rows.length },
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jit-report-${rawType}.csv"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
