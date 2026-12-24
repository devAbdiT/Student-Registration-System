import { connection } from "next/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/prisma";
import { computeTranscriptContentHash } from "@/lib/services/assessments-core";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import { getStudentPublishedGrades } from "@/lib/services/student-grades";

/**
 * Public transcript verification page.
 * Shows ONLY validity status and minimal non-sensitive metadata.
 * Flags any transcript whose underlying grades changed after issuance.
 */
export default async function VerifyTranscriptPage(props: {
  params: Promise<{ serialNumber: string }>;
}) {
  await connection();
  const { serialNumber } = await props.params;

  const issued = await prisma.issuedTranscript.findUnique({
    where: { serialNumber },
    select: {
      serialNumber: true,
      studentId: true,
      issuedAt: true,
      cgpaAtIssue: true,
      standingAtIssue: true,
      contentHash: true,
      status: true,
      revokedAt: true,
      student: { select: { userId: true, user: { select: { name: true, institutionalId: true } } } },
    },
  });

  if (!issued) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">Invalid Transcript</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            No official transcript was found for serial number{" "}
            <code className="font-mono">{serialNumber}</code>.
          </CardContent>
        </Card>
      </main>
    );
  }

  const { report } = await getStudentPublishedGrades(issued.student.userId);
  const currentHash = computeTranscriptContentHash({
    studentId: issued.studentId,
    cgpa: report.cumulativeGpa,
    courses: report.semesters.flatMap((sem) =>
      sem.courses.map((c) => ({
        semesterName: sem.semesterName,
        courseCode: c.courseCode,
        credits: c.credits,
        letterGrade: c.letterGrade,
        gradePoints: c.gradePoints,
      }))
    ),
  });

  const gradeChangedAfterIssue = currentHash !== issued.contentHash;
  const isValid = issued.status === "VALID" && !gradeChangedAfterIssue;

  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <Card>
        <CardHeader>
          <CardTitle
            className={
              isValid ? "text-success" : "text-destructive"
            }
          >
            {issued.status === "REVOKED"
              ? "Invalid — Revoked"
              : gradeChangedAfterIssue
                ? "Flagged — Grades Modified After Issue"
                : "Valid Official Transcript"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <strong>Serial Number:</strong> <code>{issued.serialNumber}</code>
          </p>
          <p>
            <strong>Student:</strong> {issued.student.user.name} (
            {issued.student.user.institutionalId ?? "—"})
          </p>
          <p>
            <strong>Issued:</strong> {formatEthiopianDateTime(issued.issuedAt)} EAT
          </p>
          <p>
            <strong>CGPA at Issue:</strong> {issued.cgpaAtIssue.toFixed(2)}
          </p>
          <p>
            <strong>Standing at Issue:</strong>{" "}
            {issued.standingAtIssue.replace("_", " ")}
          </p>
          {gradeChangedAfterIssue && (
            <p className="rounded bg-destructive/10 p-2 text-xs text-destructive">
              Warning: One or more published grades for this student have changed
              since this transcript was issued. Request a freshly issued copy.
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
