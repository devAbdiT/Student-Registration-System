import { PageContainer } from "@/components/layout/page-container";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePageRole } from "@/lib/permissions";
import { getAcademicStandingOverview } from "@/lib/services/academic-rules";

export default async function AcademicStandingPage() {
  await requirePageRole(["REGISTRAR", "ADMIN"]);
  const { policy, creditLimits, retakePolicy, records } =
    await getAcademicStandingOverview();

  return (
    <PageContainer
      title="Academic Standing & Policies"
      description="Review semester standing records, credit limits by standing, and retake policy configuration (ju.edu.et reference — confirm official values with Registrar)."
    >
      <div className="space-y-6">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Active Standing Policy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {policy ? (
                <>
                  <p>
                    <strong>{policy.name}</strong>
                  </p>
                  <p>Good Standing: CGPA ≥ {policy.goodStandingMinCgpa.toFixed(2)}</p>
                  <p>Warning: CGPA ≥ {policy.warningMinCgpa.toFixed(2)}</p>
                  <p>Probation: CGPA ≥ {policy.probationMinCgpa.toFixed(2)}</p>
                  <p>Max Consecutive Probation: {policy.maxConsecutiveProbation}</p>
                  <p>
                    Auto-hold: Probation ({policy.autoCreateHoldOnProbation ? "On" : "Off"}), Dismissal ({policy.autoCreateHoldOnDismissal ? "On" : "Off"})
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  No standing policy configured yet. Run{" "}
                  <code>npx tsx scripts/backfill-academic-rules.ts</code>.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Retake & Grade Replacement Policy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {retakePolicy ? (
                <>
                  <p>
                    <strong>{retakePolicy.name}</strong>
                  </p>
                  <p>Mode: {retakePolicy.replacementMode}</p>
                  <p>Max Attempts: {retakePolicy.maxAttempts}</p>
                  <p>Eligible Grades: {retakePolicy.retakeEligibleLetters}</p>
                </>
              ) : (
                <p className="text-muted-foreground">
                  No retake policy configured yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Credit Limits by Standing</CardTitle>
          </CardHeader>
          <CardContent>
            {creditLimits.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No credit limits configured yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Standing</TableHead>
                    <TableHead>Min Credits</TableHead>
                    <TableHead>Max Credits</TableHead>
                    <TableHead>Summer Max</TableHead>
                    <TableHead>Overload Min CGPA</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {creditLimits.map((limit) => (
                    <TableRow key={limit.id}>
                      <TableCell className="font-medium">
                        {limit.standing.replace("_", " ")}
                      </TableCell>
                      <TableCell>{limit.minCredits}</TableCell>
                      <TableCell>{limit.maxCredits}</TableCell>
                      <TableCell>{limit.summerMaxCredits}</TableCell>
                      <TableCell>{limit.overloadMinCgpa?.toFixed(2) ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Standing Records</CardTitle>
          </CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No semester standing records have been generated yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Dept</TableHead>
                    <TableHead>Semester</TableHead>
                    <TableHead>SGPA</TableHead>
                    <TableHead>CGPA</TableHead>
                    <TableHead>Final Standing</TableHead>
                    <TableHead>Hold</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        {r.student.user.name}{" "}
                        <span className="text-xs text-muted-foreground">
                          ({r.student.user.institutionalId ?? "—"})
                        </span>
                      </TableCell>
                      <TableCell>{r.student.department.code}</TableCell>
                      <TableCell>{r.semester.name}</TableCell>
                      <TableCell>{r.sgpa.toFixed(2)}</TableCell>
                      <TableCell>{r.cgpa.toFixed(2)}</TableCell>
                      <TableCell>{r.finalStanding.replace("_", " ")}</TableCell>
                      <TableCell>{r.autoHoldCreated ? "Created" : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
