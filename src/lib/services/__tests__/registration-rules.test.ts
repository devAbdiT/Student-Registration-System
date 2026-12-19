import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  findMissingPrerequisites,
  findTimetableClashes,
  getPassedCourseIds,
} from "../registration-rules-core";

describe("registration-rules prerequisite logic", () => {
  it("counts only published grades meeting the configurable pass mark", () => {
    const passed = getPassedCourseIds(
      [
        {
          courseId: "cs101",
          isPublished: true,
          sheetStatus: "PUBLISHED",
          gradePoints: 4.0,
        },
        {
          courseId: "math101",
          isPublished: false,
          sheetStatus: "DRAFT",
          gradePoints: 4.0,
        },
        {
          courseId: "phys101",
          isPublished: true,
          sheetStatus: "PUBLISHED",
          gradePoints: 1.0,
        },
        {
          courseId: "stat101",
          isPublished: true,
          sheetStatus: "APPROVED",
          gradePoints: 3.0,
        },
      ],
      2.0
    );

    assert.equal(passed.has("cs101"), true);
    assert.equal(passed.has("math101"), false);
    assert.equal(passed.has("phys101"), false);
    assert.equal(passed.has("stat101"), false);
  });

  it("supports a stricter custom pass mark", () => {
    const passed = getPassedCourseIds(
      [
        {
          courseId: "cs101",
          isPublished: true,
          sheetStatus: "PUBLISHED",
          gradePoints: 2.5,
        },
      ],
      3.0
    );
    assert.equal(passed.has("cs101"), false);
  });

  it("reports missing prerequisite course codes", () => {
    const missing = findMissingPrerequisites(
      [
        { courseId: "cs101", code: "CS101" },
        { courseId: "math101", code: "MATH101" },
      ],
      new Set(["cs101"])
    );

    assert.deepEqual(missing, [{ courseId: "math101", code: "MATH101" }]);
  });
});

describe("registration-rules timetable clash logic", () => {
  it("detects overlapping slots on the same day across selected offerings", () => {
    const clashes = findTimetableClashes([
      {
        offeringId: "off-1",
        label: "CS201 Sec A",
        dayOfWeek: "MONDAY",
        startTime: "08:30",
        endTime: "10:30",
      },
      {
        offeringId: "off-2",
        label: "SE201 Sec A",
        dayOfWeek: "MONDAY",
        startTime: "10:00",
        endTime: "12:00",
      },
    ]);

    assert.equal(clashes.length, 1);
    assert.match(clashes[0].message, /MONDAY/);
  });

  it("allows adjacent back-to-back slots and different days", () => {
    const clashes = findTimetableClashes([
      {
        offeringId: "off-1",
        label: "CS201 Sec A",
        dayOfWeek: "MONDAY",
        startTime: "08:30",
        endTime: "10:30",
      },
      {
        offeringId: "off-2",
        label: "SE201 Sec A",
        dayOfWeek: "MONDAY",
        startTime: "10:30",
        endTime: "12:30",
      },
      {
        offeringId: "off-3",
        label: "MATH101 Sec A",
        dayOfWeek: "TUESDAY",
        startTime: "08:30",
        endTime: "10:30",
      },
    ]);

    assert.equal(clashes.length, 0);
  });

  it("ignores slots belonging to the same offering", () => {
    const clashes = findTimetableClashes([
      {
        offeringId: "off-1",
        label: "CS201 Sec A",
        dayOfWeek: "MONDAY",
        startTime: "08:30",
        endTime: "10:30",
      },
      {
        offeringId: "off-1",
        label: "CS201 Sec A",
        dayOfWeek: "MONDAY",
        startTime: "09:00",
        endTime: "11:00",
      },
    ]);

    assert.equal(clashes.length, 0);
  });
});
