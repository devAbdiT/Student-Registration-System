import { requireOwnOffering } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { AuthenticatedUser } from "@/lib/session";
import type { SaveDraftGradesInput } from "@/lib/validations/grades";

export async function getGradingScalesWithBands() {
  return prisma.gradingScale.findMany({
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,
      isDefault: true,
      isActive: true,
      bands: {
        orderBy: { minScore: "desc" },
        select: {
          id: true,
          letter: true,
          minScore: true,
          maxScore: true,
          gradePoints: true,
          isPassing: true,
        },
      },
    },
  });
}

export async function getDefaultGradingScale() {
  return prisma.gradingScale.findFirst({
    where: { isDefault: true, isActive: true },
    select: {
      id: true,
      name: true,
      bands: {
        orderBy: { minScore: "desc" },
        select: {
          id: true,
          letter: true,
          minScore: true,
          maxScore: true,
          gradePoints: true,
          isPassing: true,
        },
      },
    },
  });
}

export async function getOfferingRosterForGrading(params: {
  actor: AuthenticatedUser;
  offeringId: string;
}) {
  await requireOwnOffering(params.actor, params.offeringId);

  const [offering, scale] = await Promise.all([
    prisma.courseOffering.findUnique({
      where: { id: params.offeringId },
      select: {
        id: true,
        section: true,
        course: { select: { code: true, title: true, credits: true } },
        semester: { select: { name: true } },
        gradeSheet: {
          select: {
            id: true,
            status: true,
            returnReason: true,
            submittedAt: true,
            approvedAt: true,
            publishedAt: true,
          },
        },
        registrations: {
          where: { status: "REGISTERED" },
          orderBy: { student: { user: { name: "asc" } } },
          select: {
            id: true,
            student: {
              select: {
                user: {
                  select: { name: true, institutionalId: true, email: true },
                },
              },
            },
            grade: {
              select: {
                id: true,
                numericScore: true,
                letterGrade: true,
                gradePoints: true,
                remarks: true,
                isPublished: true,
              },
            },
          },
        },
      },
    }),
    getDefaultGradingScale(),
  ]);

  if (!offering) return null;

  const roster = offering.registrations.map((reg) => ({
    registrationId: reg.id,
    gradeId: reg.grade?.id ?? null,
    studentName: reg.student.user.name,
    studentId: reg.student.user.institutionalId ?? "—",
    numericScore: reg.grade?.numericScore ?? null,
    letterGrade: reg.grade?.letterGrade ?? null,
    gradePoints: reg.grade?.gradePoints ?? null,
    remarks: reg.grade?.remarks ?? null,
    isMissing:
      reg.grade?.letterGrade == null || reg.grade.letterGrade.trim() === "",
  }));

  const missingCount = roster.filter((r) => r.isMissing).length;

  return {
    offering: {
      id: offering.id,
      code: offering.course.code,
      title: offering.course.title,
      section: offering.section,
      credits: offering.course.credits,
      semesterName: offering.semester.name,
    },
    gradeSheet: offering.gradeSheet,
    scale,
    roster,
    missingCount,
    canEdit:
      !offering.gradeSheet ||
      offering.gradeSheet.status === "DRAFT" ||
      offering.gradeSheet.status === "RETURNED",
  };
}

export async function saveDraftGrades(params: {
  actor: AuthenticatedUser;
  input: SaveDraftGradesInput;
}): Promise<
  | { ok: true; message: string; missingCount: number }
  | { ok: false; error: string }
> {
  await requireOwnOffering(params.actor, params.input.offeringId);

  const [offering, scale] = await Promise.all([
    prisma.courseOffering.findUnique({
      where: { id: params.input.offeringId },
      select: {
        id: true,
        gradeSheet: { select: { id: true, status: true } },
        registrations: {
          where: { status: "REGISTERED" },
          select: { id: true },
        },
      },
    }),
    getDefaultGradingScale(),
  ]);

  if (!offering) {
    return { ok: false, error: "Course offering not found." };
  }

  if (
    offering.gradeSheet &&
    offering.gradeSheet.status !== "DRAFT" &&
    offering.gradeSheet.status !== "RETURNED"
  ) {
    return {
      ok: false,
      error: `Cannot edit grades while the grade sheet status is ${offering.gradeSheet.status}.`,
    };
  }

  if (!scale || scale.bands.length === 0) {
    return {
      ok: false,
      error: "No active default grading scale is configured.",
    };
  }

  const registeredSet = new Set(offering.registrations.map((r) => r.id));
  const bandByLetter = new Map(
    scale.bands.map((b) => [b.letter.toUpperCase(), b])
  );

  // Validate every entry BEFORE writing anything
  const resolvedEntries: Array<{
    registrationId: string;
    numericScore: number | null;
    letterGrade: string | null;
    gradePoints: number | null;
    remarks: string | null;
  }> = [];

  for (const entry of params.input.entries) {
    if (!registeredSet.has(entry.registrationId)) {
      return {
        ok: false,
        error: "Only REGISTERED students in this offering can receive grades.",
      };
    }

    const score =
      entry.numericScore === undefined ? null : entry.numericScore;
    let letter = entry.letterGrade ? entry.letterGrade.toUpperCase() : null;
    let points: number | null = null;

    if (score !== null && !letter) {
      const matched = scale.bands.find(
        (b) => score >= b.minScore && score <= b.maxScore
      );
      if (!matched) {
        return {
          ok: false,
          error: `Score ${score} does not match any grading scale band.`,
        };
      }
      letter = matched.letter;
      points = matched.gradePoints;
    } else if (letter) {
      const matched = bandByLetter.get(letter);
      if (!matched) {
        return {
          ok: false,
          error: `Invalid letter grade "${letter}" for the active grading scale.`,
        };
      }
      points = matched.gradePoints;
    }

    resolvedEntries.push({
      registrationId: entry.registrationId,
      numericScore: score,
      letterGrade: letter,
      gradePoints: points,
      remarks: entry.remarks?.trim() || null,
    });
  }

  await prisma.$transaction(async (tx) => {
    const sheet = await tx.gradeSheet.upsert({
      where: { offeringId: offering.id },
      update: {},
      create: {
        offeringId: offering.id,
        status: "DRAFT",
      },
      select: { id: true },
    });

    for (const item of resolvedEntries) {
      await tx.grade.upsert({
        where: { registrationId: item.registrationId },
        update: {
          numericScore: item.numericScore,
          letterGrade: item.letterGrade,
          gradePoints: item.gradePoints,
          remarks: item.remarks,
          isPublished: false,
        },
        create: {
          registrationId: item.registrationId,
          gradeSheetId: sheet.id,
          numericScore: item.numericScore,
          letterGrade: item.letterGrade,
          gradePoints: item.gradePoints,
          remarks: item.remarks,
          isPublished: false,
        },
      });
    }
  });

  const missingCount = resolvedEntries.filter((e) => !e.letterGrade).length;

  return {
    ok: true,
    missingCount,
    message:
      missingCount > 0
        ? `Draft grades saved (${missingCount} student(s) still missing a grade).`
        : "Draft grades saved. All registered students have grades.",
  };
}
