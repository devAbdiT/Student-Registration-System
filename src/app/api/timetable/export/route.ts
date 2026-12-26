import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { buildIcalCalendar } from "@/lib/services/timetable-core";
import { getServerSession } from "@/lib/session";

const DAY_TO_ISO_DATE: Record<string, string> = {
  MONDAY: "2027-01-04",
  TUESDAY: "2027-01-05",
  WEDNESDAY: "2027-01-06",
  THURSDAY: "2027-01-07",
  FRIDAY: "2027-01-08",
  SATURDAY: "2027-01-09",
  SUNDAY: "2027-01-10",
};

/**
 * Exports the authenticated student's timetable (matching their REGISTERED
 * courses and scheduled exams) as an RFC-5545 `.ics` calendar file.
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
    key: `ical-export:${user.id}`,
    limit: 15,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const registrations = await prisma.registration.findMany({
    where: { student: { userId: user.id }, status: "REGISTERED" },
    select: {
      offering: {
        select: {
          section: true,
          course: { select: { code: true, title: true } },
          scheduleSlots: {
            select: {
              id: true,
              dayOfWeek: true,
              startTime: true,
              endTime: true,
              room: true,
              slotType: true,
            },
          },
          examSessions: {
            select: {
              id: true,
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
  });

  const events = registrations.flatMap((reg) => {
    const classEvents = reg.offering.scheduleSlots.map((slot) => ({
      uid: `slot-${slot.id}@jit.edu.et`,
      summary: `${reg.offering.course.code} Sec ${reg.offering.section} (${slot.slotType})`,
      location: slot.room,
      description: reg.offering.course.title,
      date: DAY_TO_ISO_DATE[slot.dayOfWeek] ?? "2027-01-04",
      startTime: slot.startTime,
      endTime: slot.endTime,
      weekly: true,
    }));

    const examEvents = reg.offering.examSessions.map((ex) => ({
      uid: `exam-${ex.id}@jit.edu.et`,
      summary: `${ex.examType} EXAM: ${reg.offering.course.code} Sec ${reg.offering.section}`,
      location: ex.room ? `${ex.room.building.code}-${ex.room.code}` : "TBA",
      description: reg.offering.course.title,
      date: ex.examDate.toISOString().slice(0, 10),
      startTime: ex.startTime,
      endTime: ex.endTime,
      weekly: false,
    }));

    return [...classEvents, ...examEvents];
  });

  const ics = buildIcalCalendar("JIT Student Timetable", events);

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="jit-timetable.ics"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
