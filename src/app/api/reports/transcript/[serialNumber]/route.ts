import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import { getStudentPublishedGrades } from "@/lib/services/student-grades";
import { getServerSession } from "@/lib/session";

/**
 * Generates an official verifiable transcript PDF with a unique serial number
 * and an embedded QR code linking to the public verification page.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ serialNumber: string }> }
) {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = await checkSharedRateLimit({
    key: `pdf-transcript:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const { serialNumber } = await context.params;
  const issued = await prisma.issuedTranscript.findUnique({
    where: { serialNumber },
    select: {
      serialNumber: true,
      issuedAt: true,
      cgpaAtIssue: true,
      standingAtIssue: true,
      status: true,
      student: { select: { userId: true } },
    },
  });
  if (!issued) {
    return NextResponse.json({ error: "Transcript not found." }, { status: 404 });
  }

  const isPrivileged = user.role === "ADMIN" || user.role === "REGISTRAR";
  if (!isPrivileged && issued.student.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { student, report } = await getStudentPublishedGrades(issued.student.userId);
  if (!student) {
    return NextResponse.json({ error: "Student profile missing." }, { status: 404 });
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const verifyUrl = `${baseUrl.replace(/\/$/, "")}/verify/transcript/${issued.serialNumber}`;
  const qrPng = await QRCode.toBuffer(verifyUrl, { width: 120, margin: 1 });

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const qrImage = await pdfDoc.embedPng(qrPng);

  const navy = rgb(0.06, 0.16, 0.29);
  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.28, 0.33, 0.41);

  let page = pdfDoc.addPage([595.28, 841.89]);
  let y = 790;

  page.drawImage(qrImage, { x: 465, y: 710, width: 85, height: 85 });
  page.drawText("JIT Student Registration System", { x: 50, y, size: 15, font: bold, color: navy });
  y -= 18;
  page.drawText("Official Academic Transcript", { x: 50, y, size: 12, font: bold, color: dark });
  y -= 16;
  page.drawText(`Serial: ${issued.serialNumber}`, { x: 50, y, size: 9, font, color: muted });
  y -= 13;
  page.drawText(`Issued: ${formatEthiopianDateTime(issued.issuedAt)} EAT`, { x: 50, y, size: 9, font, color: muted });
  y -= 13;
  page.drawText(`Student: ${student.name} (${student.institutionalId})`, { x: 50, y, size: 9.5, font, color: dark });
  y -= 13;
  page.drawText(`Department: ${student.departmentName}`, { x: 50, y, size: 9.5, font, color: dark });
  y -= 13;
  page.drawText(`Standing at Issue: ${issued.standingAtIssue.replace("_", " ")}  |  Status: ${issued.status}`, {
    x: 50,
    y,
    size: 9,
    font,
    color: dark,
  });
  y -= 24;

  for (const sem of report.semesters) {
    if (y < 90) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = 790;
    }
    page.drawText(`${sem.semesterName} (${sem.academicYearLabel}) — SGPA: ${sem.gpa.toFixed(2)}`, {
      x: 50,
      y,
      size: 10.5,
      font: bold,
      color: navy,
    });
    y -= 14;
    for (const c of sem.courses) {
      if (y < 60) {
        page = pdfDoc.addPage([595.28, 841.89]);
        y = 790;
      }
      page.drawText(`${c.courseCode}   ${c.courseTitle.slice(0, 38)}`, { x: 55, y, size: 9, font, color: dark });
      page.drawText(`${c.credits} cr`, { x: 390, y, size: 9, font, color: dark });
      page.drawText(`${c.letterGrade} (${c.gradePoints.toFixed(2)})`, { x: 450, y, size: 9, font, color: dark });
      y -= 13;
    }
    y -= 8;
  }

  y -= 8;
  page.drawText(`Cumulative GPA (CGPA at issue): ${issued.cgpaAtIssue.toFixed(2)}`, {
    x: 50,
    y,
    size: 11,
    font: bold,
    color: navy,
  });
  y -= 14;
  page.drawText(`Verify authenticity: ${verifyUrl}`, { x: 50, y, size: 8, font, color: muted });

  const pdfBytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${issued.serialNumber}.pdf"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
