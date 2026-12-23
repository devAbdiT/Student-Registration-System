import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getServerSession } from "@/lib/session";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import { getStudentPublishedGrades } from "@/lib/services/student-grades";

/**
 * Generates an academic grade report PDF strictly for the authenticated STUDENT.
 * Any query parameter (e.g. ?studentId=...) is intentionally ignored so one
 * student can never download another student's report.
 */
export async function GET() {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== "STUDENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const limit = await checkSharedRateLimit({
    key: `pdf-grades:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many report requests. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const { student, report } = await getStudentPublishedGrades(user.id);
  if (!student) {
    return NextResponse.json(
      { error: "No student profile found." },
      { status: 404 }
    );
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const navy = rgb(0.06, 0.16, 0.29);
  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.28, 0.33, 0.41);

  let page = pdfDoc.addPage([595.28, 841.89]); // A4
  let y = 790;

  const ensureSpace = (needed: number) => {
    if (y - needed < 60) {
      page = pdfDoc.addPage([595.28, 841.89]);
      y = 790;
    }
  };

  // Header
  page.drawText("JIT Student Registration System", {
    x: 50,
    y,
    size: 16,
    font: bold,
    color: navy,
  });
  y -= 20;
  page.drawText("Official Published Grade Report", {
    x: 50,
    y,
    size: 12,
    font,
    color: muted,
  });
  y -= 26;

  // Student info
  const infoLines = [
    `Student: ${student.name}`,
    `Institutional ID: ${student.institutionalId}`,
    `Email: ${student.email}`,
    `Department: ${student.departmentName}`,
    `Admission Year: ${student.admissionYear}`,
    `Generated: ${formatEthiopianDateTime(new Date())} EAT (Africa/Addis_Ababa)`,
  ];
  for (const line of infoLines) {
    page.drawText(line, { x: 50, y, size: 10, font, color: dark });
    y -= 14;
  }

  y -= 10;
  page.drawLine({
    start: { x: 50, y },
    end: { x: 545, y },
    thickness: 1,
    color: navy,
  });
  y -= 22;

  if (report.semesters.length === 0) {
    page.drawText("No published grades are available yet.", {
      x: 50,
      y,
      size: 11,
      font,
      color: muted,
    });
    y -= 20;
  } else {
    for (const sem of report.semesters) {
      ensureSpace(70);
      page.drawText(`${sem.semesterName} (${sem.academicYearLabel})`, {
        x: 50,
        y,
        size: 11,
        font: bold,
        color: navy,
      });
      y -= 16;

      // Column headers
      page.drawText("Code", { x: 50, y, size: 9, font: bold, color: muted });
      page.drawText("Title", { x: 120, y, size: 9, font: bold, color: muted });
      page.drawText("Cr", { x: 380, y, size: 9, font: bold, color: muted });
      page.drawText("Grade", { x: 425, y, size: 9, font: bold, color: muted });
      page.drawText("Points", { x: 485, y, size: 9, font: bold, color: muted });
      y -= 14;

      for (const course of sem.courses) {
        ensureSpace(20);
        const title =
          course.courseTitle.length > 42
            ? `${course.courseTitle.slice(0, 39)}...`
            : course.courseTitle;
        page.drawText(course.courseCode, {
          x: 50,
          y,
          size: 9,
          font,
          color: dark,
        });
        page.drawText(title, { x: 120, y, size: 9, font, color: dark });
        page.drawText(String(course.credits), {
          x: 380,
          y,
          size: 9,
          font,
          color: dark,
        });
        page.drawText(course.letterGrade, {
          x: 425,
          y,
          size: 9,
          font,
          color: dark,
        });
        page.drawText(course.gradePoints.toFixed(2), {
          x: 485,
          y,
          size: 9,
          font,
          color: dark,
        });
        y -= 14;
      }

      page.drawText(
        `Semester Credits: ${sem.credits}    Semester GPA: ${sem.gpa.toFixed(2)}`,
        { x: 50, y: y - 4, size: 9, font: bold, color: dark }
      );
      y -= 26;
    }
  }

  ensureSpace(40);
  page.drawLine({
    start: { x: 50, y },
    end: { x: 545, y },
    thickness: 1,
    color: navy,
  });
  y -= 18;
  page.drawText(
    `Cumulative Credits: ${report.cumulativeCredits}    Cumulative GPA (CGPA): ${report.cumulativeGpa.toFixed(2)}`,
    { x: 50, y, size: 11, font: bold, color: navy }
  );

  if (report.repeatedCourseCodes.length > 0) {
    y -= 16;
    page.drawText(
      `Note: Repeated courses (latest attempt counted in CGPA): ${report.repeatedCourseCodes.join(", ")}`,
      { x: 50, y, size: 9, font, color: muted }
    );
  }

  const pdfBytes = await pdfDoc.save();
  const safeId = student.institutionalId.replace(/[^a-zA-Z0-9_-]/g, "_");

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="grade-report-${safeId}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
