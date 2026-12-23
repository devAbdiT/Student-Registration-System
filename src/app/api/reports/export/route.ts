import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { logActivity } from "@/lib/activity-log";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getServerSession } from "@/lib/session";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import { getReportTableData, isReportType } from "@/lib/services/reports";

/**
 * Exports institutional reports as PDF.
 * Only ADMIN and REGISTRAR roles may export.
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
    key: `pdf-export:${user.id}`,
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

  const semesterId = sp.get("semesterId") || undefined;
  const departmentId = sp.get("departmentId") || undefined;

  const data = await getReportTableData({
    type: rawType,
    semesterId,
    departmentId,
    page: 1,
    pageSize: 500,
  });

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.06, 0.16, 0.29);
  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.28, 0.33, 0.41);

  let page = pdfDoc.addPage([841.89, 595.28]); // A4 landscape
  let y = 550;

  const ensureSpace = (needed: number) => {
    if (y - needed < 40) {
      page = pdfDoc.addPage([841.89, 595.28]);
      y = 550;
    }
  };

  page.drawText(`JIT Student Registration System — ${data.title}`, {
    x: 40,
    y,
    size: 14,
    font: bold,
    color: navy,
  });
  y -= 18;
  page.drawText(
    `Generated: ${formatEthiopianDateTime(new Date())} EAT · Rows: ${data.rows.length} of ${data.totalCount} · Exported by: ${user.email}`,
    { x: 40, y, size: 9, font, color: muted }
  );
  y -= 20;

  const colWidth = 760 / data.headers.length;
  data.headers.forEach((h, idx) => {
    page.drawText(h, {
      x: 40 + idx * colWidth,
      y,
      size: 9,
      font: bold,
      color: navy,
    });
  });
  y -= 8;
  page.drawLine({
    start: { x: 40, y },
    end: { x: 800, y },
    thickness: 1,
    color: navy,
  });
  y -= 14;

  if (data.rows.length === 0) {
    page.drawText("No records matched the selected filters.", {
      x: 40,
      y,
      size: 9,
      font,
      color: muted,
    });
  } else {
    for (const row of data.rows) {
      ensureSpace(16);
      row.forEach((cell, idx) => {
        const truncated = cell.length > 28 ? `${cell.slice(0, 25)}...` : cell;
        page.drawText(truncated, {
          x: 40 + idx * colWidth,
          y,
          size: 8.5,
          font,
          color: dark,
        });
      });
      y -= 14;
    }
  }

  await logActivity({
    actorId: user.id,
    action: "REPORT_EXPORTED",
    entityType: "Report",
    metadata: { type: rawType, rowCount: data.rows.length },
  });

  const pdfBytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="jit-report-${rawType}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
