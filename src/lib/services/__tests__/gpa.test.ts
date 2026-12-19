import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildStudentAcademicReport, calculateGpa } from "../gpa-core";

describe("gpa-core calculations", () => {
  it("matches hand calculation for weighted GPA", () => {
    const result = calculateGpa([
      { credits: 3, gradePoints: 4.0 }, // 12
      { credits: 4, gradePoints: 3.5 }, // 14
    ]);
    assert.equal(result.totalCredits, 7);
    assert.equal(result.totalQualityPoints, 26);
    assert.equal(result.gpa, 3.71);
  });

  it("replaces earlier attempt in CGPA when a course is repeated", () => {
    const report = buildStudentAcademicReport([
      {
        courseId: "cs101",
        courseCode: "CS101",
        courseTitle: "Intro to Computing",
        credits: 3,
        letterGrade: "D",
        gradePoints: 1.0,
        semesterId: "sem1",
        semesterName: "Semester 1 (2025/2026)",
        academicYearLabel: "2025/2026",
        semesterStartDate: new Date("2025-09-15T00:00:00Z"),
        publishedAt: new Date("2026-01-20T00:00:00Z"),
      },
      {
        courseId: "math101",
        courseCode: "MATH101",
        courseTitle: "Calculus I",
        credits: 4,
        letterGrade: "A",
        gradePoints: 4.0,
        semesterId: "sem1",
        semesterName: "Semester 1 (2025/2026)",
        academicYearLabel: "2025/2026",
        semesterStartDate: new Date("2025-09-15T00:00:00Z"),
        publishedAt: new Date("2026-01-20T00:00:00Z"),
      },
      {
        courseId: "cs101",
        courseCode: "CS101",
        courseTitle: "Intro to Computing",
        credits: 3,
        letterGrade: "B+",
        gradePoints: 3.5,
        semesterId: "sem2",
        semesterName: "Semester 2 (2025/2026)",
        academicYearLabel: "2025/2026",
        semesterStartDate: new Date("2026-02-15T00:00:00Z"),
        publishedAt: new Date("2026-06-20T00:00:00Z"),
      },
    ]);

    assert.equal(report.semesters[0].gpa, 2.71);
    assert.equal(report.semesters[1].gpa, 3.5);
    assert.equal(report.cumulativeCredits, 7);
    assert.equal(report.cumulativeGpa, 3.79);
    assert.deepEqual(report.repeatedCourseCodes, ["CS101"]);
  });

  it("returns 0.00 GPA for empty records", () => {
    const report = buildStudentAcademicReport([]);
    assert.equal(report.cumulativeCredits, 0);
    assert.equal(report.cumulativeGpa, 0);
    assert.deepEqual(report.semesters, []);
  });
});
