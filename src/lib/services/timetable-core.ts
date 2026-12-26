/**
 * Pure, DB-free room/instructor/exam clash detection and RFC-5545 iCal export
 * helpers for Phase P6.
 */

export interface TimedSlot {
  id: string;
  label: string;
  dayOrDate: string; // e.g. "MONDAY" or "2027-01-15"
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  roomKey?: string | null;
  instructorIds?: string[];
}

export interface ClashDetail {
  type: "ROOM" | "INSTRUCTOR" | "STUDENT_EXAM";
  message: string;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function timeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a0 = toMinutes(startA);
  const a1 = toMinutes(endA);
  const b0 = toMinutes(startB);
  const b1 = toMinutes(endB);
  return a0 < b1 && b0 < a1;
}

/**
 * Checks a candidate schedule/exam slot against existing slots for room and
 * instructor clashes on the same day or exam date.
 */
export function detectScheduleClashes(
  candidate: TimedSlot,
  existing: TimedSlot[]
): ClashDetail[] {
  const clashes: ClashDetail[] = [];

  for (const other of existing) {
    if (other.id === candidate.id) continue;
    if (other.dayOrDate !== candidate.dayOrDate) continue;
    if (
      !timeRangesOverlap(
        candidate.startTime,
        candidate.endTime,
        other.startTime,
        other.endTime
      )
    ) {
      continue;
    }

    if (
      candidate.roomKey &&
      other.roomKey &&
      candidate.roomKey === other.roomKey
    ) {
      clashes.push({
        type: "ROOM",
        message: `Room clash with ${other.label} on ${other.dayOrDate} (${other.startTime}-${other.endTime}).`,
      });
    }

    if (candidate.instructorIds && other.instructorIds) {
      const otherSet = new Set(other.instructorIds);
      if (candidate.instructorIds.some((id) => otherSet.has(id))) {
        clashes.push({
          type: "INSTRUCTOR",
          message: `Instructor clash with ${other.label} on ${other.dayOrDate} (${other.startTime}-${other.endTime}).`,
        });
      }
    }
  }

  return clashes;
}

/**
 * Detects any student who would have two overlapping exams on the same date.
 */
export function detectStudentExamClashes(params: {
  candidateDate: string;
  candidateStart: string;
  candidateEnd: string;
  candidateStudentIds: string[];
  existingExams: Array<{
    label: string;
    examDate: string;
    startTime: string;
    endTime: string;
    studentIds: string[];
  }>;
}): ClashDetail[] {
  const clashes: ClashDetail[] = [];
  const candidateSet = new Set(params.candidateStudentIds);

  for (const exam of params.existingExams) {
    if (exam.examDate !== params.candidateDate) continue;
    if (
      !timeRangesOverlap(
        params.candidateStart,
        params.candidateEnd,
        exam.startTime,
        exam.endTime
      )
    ) {
      continue;
    }
    const overlappingCount = exam.studentIds.filter((id) =>
      candidateSet.has(id)
    ).length;
    if (overlappingCount > 0) {
      clashes.push({
        type: "STUDENT_EXAM",
        message: `${overlappingCount} student(s) have a conflicting exam (${exam.label}) on ${exam.examDate} (${exam.startTime}-${exam.endTime}).`,
      });
    }
  }

  return clashes;
}

function escapeIcalText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function formatIcalDateTime(dateIso: string, hhmm: string): string {
  const [y, mo, d] = dateIso.split("-");
  const [h, m] = hhmm.split(":");
  return `${y}${mo}${d}T${h}${m}00`;
}

export interface IcalEventInput {
  uid: string;
  summary: string;
  location?: string;
  description?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  weekly?: boolean;
}

/**
 * Generates an RFC-5545 `.ics` calendar string in Africa/Addis_Ababa time.
 */
export function buildIcalCalendar(
  calendarName: string,
  events: IcalEventInput[]
): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//JIT//Student Registration System//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcalText(calendarName)}`,
    "X-WR-TIMEZONE:Africa/Addis_Ababa",
  ];

  for (const ev of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${ev.uid}`);
    lines.push(`DTSTART;TZID=Africa/Addis_Ababa:${formatIcalDateTime(ev.date, ev.startTime)}`);
    lines.push(`DTEND;TZID=Africa/Addis_Ababa:${formatIcalDateTime(ev.date, ev.endTime)}`);
    if (ev.weekly) {
      lines.push("RRULE:FREQ=WEEKLY;COUNT=16");
    }
    lines.push(`SUMMARY:${escapeIcalText(ev.summary)}`);
    if (ev.location) lines.push(`LOCATION:${escapeIcalText(ev.location)}`);
    if (ev.description) lines.push(`DESCRIPTION:${escapeIcalText(ev.description)}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
