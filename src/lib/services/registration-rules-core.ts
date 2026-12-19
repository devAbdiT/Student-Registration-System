export const DEFAULT_MIN_PASS_GRADE_POINTS = 2.0;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeMinutes(time: string): number {
  const match = TIME_PATTERN.exec(time);
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function timeSlotsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = parseTimeMinutes(startA);
  const a2 = parseTimeMinutes(endA);
  const b1 = parseTimeMinutes(startB);
  const b2 = parseTimeMinutes(endB);
  if (a1 < 0 || a2 < 0 || b1 < 0 || b2 < 0) return false;
  return a1 < b2 && b1 < a2;
}

export interface SlotForClashCheck {
  offeringId: string;
  label: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

export interface GradeForPrereqCheck {
  courseId: string;
  isPublished: boolean;
  sheetStatus: string;
  gradePoints: number | null;
}

/**
 * Pure helper: determines which prerequisite course IDs are passed using only
 * published grades from published grade sheets and a configurable minimum pass mark.
 */
export function getPassedCourseIds(
  grades: GradeForPrereqCheck[],
  minPassGradePoints: number = DEFAULT_MIN_PASS_GRADE_POINTS
): Set<string> {
  const passed = new Set<string>();
  for (const grade of grades) {
    if (!grade.isPublished || grade.sheetStatus !== "PUBLISHED") {
      continue;
    }
    if (grade.gradePoints !== null && grade.gradePoints >= minPassGradePoints) {
      passed.add(grade.courseId);
    }
  }
  return passed;
}

/**
 * Pure helper: returns missing prerequisite courses for a single target offering.
 */
export function findMissingPrerequisites(
  prerequisites: Array<{ courseId: string; code: string }>,
  passedCourseIds: Set<string>
): Array<{ courseId: string; code: string }> {
  return prerequisites.filter((p) => !passedCourseIds.has(p.courseId));
}

/**
 * Pure helper: finds all pairwise timetable clashes among schedule slots
 * from different offerings.
 */
export function findTimetableClashes(
  slots: SlotForClashCheck[]
): Array<{ message: string; offeringA: string; offeringB: string }> {
  const clashes: Array<{
    message: string;
    offeringA: string;
    offeringB: string;
  }> = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];
      if (a.offeringId === b.offeringId) continue;
      if (a.dayOfWeek !== b.dayOfWeek) continue;
      if (!timeSlotsOverlap(a.startTime, a.endTime, b.startTime, b.endTime)) {
        continue;
      }

      const pairKey = [
        a.offeringId,
        b.offeringId,
        a.dayOfWeek,
        a.startTime,
        b.startTime,
      ]
        .sort()
        .join("|");

      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      clashes.push({
        offeringA: a.offeringId,
        offeringB: b.offeringId,
        message: `Timetable clash on ${a.dayOfWeek}: ${a.label} (${a.startTime}-${a.endTime}) overlaps with ${b.label} (${b.startTime}-${b.endTime}).`,
      });
    }
  }

  return clashes;
}
