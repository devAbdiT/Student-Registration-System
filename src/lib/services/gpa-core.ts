export interface PublishedGradeInput {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  letterGrade: string;
  gradePoints: number;
  semesterId: string;
  semesterName: string;
  academicYearLabel: string;
  semesterStartDate: Date;
  publishedAt: Date;
}

export interface GpaSummary {
  totalCredits: number;
  totalQualityPoints: number;
  gpa: number;
}

export interface SemesterGradesSummary {
  semesterId: string;
  semesterName: string;
  academicYearLabel: string;
  credits: number;
  gpa: number;
  courses: PublishedGradeInput[];
}

export interface StudentAcademicReport {
  semesters: SemesterGradesSummary[];
  cumulativeCredits: number;
  cumulativeGpa: number;
  repeatedCourseCodes: string[];
}

export function roundGpa(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateGpa(
  items: Array<{ credits: number; gradePoints: number }>
): GpaSummary {
  let totalCredits = 0;
  let totalQualityPoints = 0;

  for (const item of items) {
    if (item.credits <= 0) continue;
    totalCredits += item.credits;
    totalQualityPoints += item.credits * item.gradePoints;
  }

  return {
    totalCredits,
    totalQualityPoints: roundGpa(totalQualityPoints),
    gpa: totalCredits > 0 ? roundGpa(totalQualityPoints / totalCredits) : 0,
  };
}

/**
 * Computes semester GPAs and cumulative GPA.
 * Repeated course rule: in CGPA, only the latest published attempt per courseId counts.
 */
export function buildStudentAcademicReport(
  records: PublishedGradeInput[]
): StudentAcademicReport {
  const sorted = [...records].sort((a, b) => {
    const semDiff =
      a.semesterStartDate.getTime() - b.semesterStartDate.getTime();
    if (semDiff !== 0) return semDiff;
    return a.publishedAt.getTime() - b.publishedAt.getTime();
  });

  // Group by semester (preserving chronological order)
  const semMap = new Map<string, SemesterGradesSummary>();
  for (const rec of sorted) {
    const existing = semMap.get(rec.semesterId);
    if (existing) {
      existing.courses.push(rec);
    } else {
      semMap.set(rec.semesterId, {
        semesterId: rec.semesterId,
        semesterName: rec.semesterName,
        academicYearLabel: rec.academicYearLabel,
        credits: 0,
        gpa: 0,
        courses: [rec],
      });
    }
  }

  const semesters: SemesterGradesSummary[] = [];
  for (const sem of semMap.values()) {
    const summary = calculateGpa(sem.courses);
    sem.credits = summary.totalCredits;
    sem.gpa = summary.gpa;
    semesters.push(sem);
  }

  // Latest published attempt per courseId for cumulative GPA
  const latestByCourse = new Map<string, PublishedGradeInput>();
  const seenCounts = new Map<string, number>();

  for (const rec of sorted) {
    latestByCourse.set(rec.courseId, rec);
    seenCounts.set(rec.courseCode, (seenCounts.get(rec.courseCode) ?? 0) + 1);
  }

  const repeatedCourseCodes = Array.from(seenCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([code]) => code)
    .sort();

  const cumulative = calculateGpa(Array.from(latestByCourse.values()));

  return {
    semesters,
    cumulativeCredits: cumulative.totalCredits,
    cumulativeGpa: cumulative.gpa,
    repeatedCourseCodes,
  };
}
