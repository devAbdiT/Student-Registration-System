import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import { getServerSession } from "@/lib/session";

/**
 * Generates an official Student Status Letter PDF for the authenticated STUDENT.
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
    key: `pdf-status-letter:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const student = await prisma.studentProfile.findUnique({
    where: { userId: user.id },
    select: {
      admissionYear: true,
      yearLevel: true,
      academicStatus: true,
      department: { select: { name: true } },
      program: { select: { name: true } },
      user: { select: { name: true, institutionalId: true } },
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

  let y = 760;
  page.drawText("JIT Student Registration System", { x: 60, y, size: 16, font: bold, color: navy });
  y -= 24;
  page.drawText("TO WHOM IT MAY CONCERN", { x: 60, y, size: 12, font: bold, color: dark });
  y -= 28;
  page.drawText(`Date: ${formatEthiopianDateTime(new Date())} EAT`, { x: 60, y, size: 10, font, color: dark });
  y -= 28;

  const lines = [
    `This is to certify that ${student.user.name} (Institutional ID: ${student.user.institutionalId ?? "N/A"})`,
    `is a registered student in the ${student.program?.name ?? student.department.name}`,
    `program within the Department of ${student.department.name}.`,
    ``,
    `Admission Year: ${student.admissionYear}`,
    `Current Year Level: Year ${student.yearLevel}`,
    `Current Academic Status: ${student.academicStatus.replace("_", " ")}`,
    ``,
    `This letter is generated electronically for official verification purposes.`,
  ];

  for (const line of lines) {
    page.drawText(line, { x: 60, y, size: 11, font, color: dark });
    y -= 18;
  }

  const pdfBytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="student-status-letter.pdf"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
