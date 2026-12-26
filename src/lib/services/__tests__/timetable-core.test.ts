import { describe, expect, it } from "vitest";
import {
  buildIcalCalendar,
  detectScheduleClashes,
  detectStudentExamClashes,
  timeRangesOverlap,
} from "@/lib/services/timetable-core";

describe("timetable clash detection", () => {
  it("handles overlap and adjacent back-to-back boundaries", () => {
    expect(timeRangesOverlap("08:30", "10:30", "10:00", "12:00")).toBe(true);
    expect(timeRangesOverlap("08:30", "10:30", "10:30", "12:30")).toBe(false);
  });

  it("detects both room and instructor clashes on the same day", () => {
    const clashes = detectScheduleClashes(
      {
        id: "new",
        label: "SE301 Sec A",
        dayOrDate: "TUESDAY",
        startTime: "09:00",
        endTime: "11:00",
        roomKey: "B1-101",
        instructorIds: ["inst-1"],
      },
      [
        {
          id: "ex-1",
          label: "CS201 Sec A",
          dayOrDate: "TUESDAY",
          startTime: "10:00",
          endTime: "12:00",
          roomKey: "B1-101",
          instructorIds: ["inst-1"],
        },
        {
          id: "ex-2",
          label: "MATH101 Sec A",
          dayOrDate: "TUESDAY",
          startTime: "11:00",
          endTime: "13:00",
          roomKey: "B1-101",
          instructorIds: ["inst-1"],
        },
      ]
    );

    expect(clashes.map((c) => c.type).sort()).toEqual(["INSTRUCTOR", "ROOM"]);
  });

  it("detects students with two overlapping exams at once", () => {
    const clashes = detectStudentExamClashes({
      candidateDate: "2027-01-15",
      candidateStart: "09:00",
      candidateEnd: "12:00",
      candidateStudentIds: ["s1", "s2", "s3"],
      existingExams: [
        {
          label: "CS101 Final",
          examDate: "2027-01-15",
          startTime: "10:30",
          endTime: "13:00",
          studentIds: ["s2", "s4", "s3"],
        },
        {
          label: "PHY101 Final",
          examDate: "2027-01-16",
          startTime: "09:00",
          endTime: "12:00",
          studentIds: ["s1", "s2"],
        },
      ],
    });

    expect(clashes).toHaveLength(1);
    expect(clashes[0].type).toBe("STUDENT_EXAM");
    expect(clashes[0].message).toContain("2 student(s)");
  });
});

describe("RFC-5545 iCal export", () => {
  it("generates valid VCALENDAR output in Africa/Addis_Ababa timezone", () => {
    const ics = buildIcalCalendar("JIT Student Timetable", [
      {
        uid: "ev-1@jit.edu.et",
        summary: "CS101, Intro to Computing",
        location: "Block A; Room 101",
        date: "2027-01-15",
        startTime: "08:30",
        endTime: "10:30",
        weekly: true,
      },
    ]);

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("X-WR-TIMEZONE:Africa/Addis_Ababa");
    expect(ics).toContain("DTSTART;TZID=Africa/Addis_Ababa:20270115T083000");
    expect(ics).toContain("RRULE:FREQ=WEEKLY;COUNT=16");
    expect(ics).toContain("SUMMARY:CS101\\, Intro to Computing");
    expect(ics).toContain("LOCATION:Block A\\; Room 101");
    expect(ics).toContain("END:VCALENDAR");
  });
});
