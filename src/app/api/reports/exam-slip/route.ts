import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import { getServerSession } from "@/lib/session";

/**
 * Generates an Exam Admission Slip PDF strictly for the authenticated STUDENT,
 * listing only their REGISTERED offerings and scheduled exams.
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
    key: `pdf-exam-slip:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: user.id },
    select: {
      department: { select: { name: true } },
      user: { select: { name: true, institutionalId: true } },
      registrations: {
        where: { status: "REGISTERED" },
        select: {
          offering: {
            select: {
              section: true,
              course: { select: { code: true, title: true } },
              examSessions: {
                orderBy: { examDate: "asc" },
                select: {
                  examType: true,
                  examDate: true,
                  startTime: true,
                  endTime: true,
                  room: { select: { code: true, building: { select: { code: true } } } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const page = pdfDoc.addPage([595.28, 841.89]);
  const navy = rgb(0.06, 0.16, 0.29);
  const dark = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.28, 0.33, 0.41);

  let y = 790;
  page.drawText("JIT Student Registration System", { x: 50, y, size: 15, font: bold, color: navy });
  y -= 18;
  page.drawText("Exam Admission Slip", { x: 50, y, size: 12, font: bold, color: dark });
  y -= 16;
  page.drawText(`Student: ${student.user.name} (${student.user.institutionalId ?? "—"})`, { x: 50, y, size: 9.5, font, color: dark });
  y -= 13;
  page.drawText(`Department: ${student.department.name}`, { x: 50, y, size: 9.5, font, color: dark });
  y -= 13;
  page.drawText(`Generated: ${formatEthiopianDateTime(new Date())} EAT`, { x: 50, y, size: 9, font, color: muted });
  y -= 24;

  const examRows = student.registrations.flatMap((reg) =>
    reg.offering.examSessions.map((ex) => ({
      course: `${reg.offering.course.code} Sec ${reg.offering.section}`,
      type: ex.examType,
      date: ex.examDate.toISOString().slice(0, 10),
      time: `${ex.startTime}-${ex.endTime}`,
      room: ex.room ? `${ex.room.building.code}-${ex.room.code}` : "TBA",
    }))
  );

  if (examRows.length === 0) {
    page.drawText("No exam sessions have been scheduled for your registered courses yet.", {
      x: 50,
      y,
      size: 10,
      font,
      color: muted,
    });
  } else {
    page.drawText("Course", { x: 50, y, size: 9, font: bold, color: navy });
    page.drawText("Type", { x: 170, y, size: 9, font: bold, color: navy });
    page.drawText("Date", { x: 250, y, size: 9, font: bold, color: navy });
    page.drawText("Time", { x: 350, y, size: 9, font: bold, color: navy });
    page.drawText("Room", { x: 455, y, size: 9, font: bold, color: navy });
    y -= 16;

    for (const row of examRows) {
      page.drawText(row.course, { x: 50, y, size: 9, font, color: dark });
      page.drawText(row.type, { x: 170, y, size: 9, font, color: dark });
      page.drawText(row.date, { x: 250, y, size: 9, font, color: dark });
      page.drawText(row.time, { x: 350, y, size: 9, font, color: dark });
      page.drawText(row.room, { x: 455, y, size: 9, font, color: dark });
      y -= 14;
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="exam-admission-slip.pdf"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
