import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DegreeAuditSummary } from "@/lib/services/academic-rules-core";

interface DegreeAuditViewProps {
  programName: string | null;
  programCode: string | null;
  curriculumLabel: string | null;
  totalCreditsRequired: number;
  audit: DegreeAuditSummary;
}

const STATUS_STYLE: Record<string, string> = {
  COMPLETED: "bg-success/15 text-success",
  IN_PROGRESS: "bg-primary/10 text-primary",
  REMAINING: "bg-muted text-muted-foreground",
};

export function DegreeAuditView({
  programName,
  programCode,
  curriculumLabel,
  totalCreditsRequired,
  audit,
}: DegreeAuditViewProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Completed Credits
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-success">
            {audit.completedCredits}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              In Progress
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold text-primary">
            {audit.inProgressCredits}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Remaining
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {audit.remainingCredits}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Program Total
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-bold">
            {totalCreditsRequired || audit.totalCurriculumCredits}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {programName ? `${programName} (${programCode})` : "No program assigned"}
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Curriculum version: {curriculumLabel ?? "Not assigned yet (run backfill script)"}
          </p>
        </CardHeader>
        <CardContent>
          {audit.items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No curriculum courses are linked yet. Ask the registrar or administrator to assign a curriculum version.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Year / Term</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Credits</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {audit.items.map((item) => (
                    <TableRow key={item.courseId}>
                      <TableCell>
                        Year {item.yearLevel} · {item.term.replace("_", " ")}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{item.code}</TableCell>
                      <TableCell>
                        {item.title}
                        {item.satisfiedByEquivalent && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            (via equivalent)
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{item.category}</TableCell>
                      <TableCell>{item.credits}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[item.status]}`}
                        >
                          {item.status.replace("_", " ")}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
