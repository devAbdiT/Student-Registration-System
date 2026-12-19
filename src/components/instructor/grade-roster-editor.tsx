"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { saveDraftGradesAction } from "@/actions/grades";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export interface RosterGradeRow {
  registrationId: string;
  studentName: string;
  studentId: string;
  numericScore: number | null;
  letterGrade: string | null;
  gradePoints: number | null;
  remarks: string | null;
  isMissing: boolean;
}

export function GradeRosterEditor({
  offeringId,
  canEdit,
  letters,
  initialRoster,
}: {
  offeringId: string;
  canEdit: boolean;
  letters: string[];
  initialRoster: RosterGradeRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rows, setRows] = useState(
    initialRoster.map((r) => ({
      registrationId: r.registrationId,
      studentName: r.studentName,
      studentId: r.studentId,
      numericScore: r.numericScore === null ? "" : String(r.numericScore),
      letterGrade: r.letterGrade ?? "",
      remarks: r.remarks ?? "",
    }))
  );

  const missingCount = rows.filter(
    (r) => !r.letterGrade.trim() && !r.numericScore.trim()
  ).length;

  function updateRow(
    idx: number,
    patch: Partial<{ numericScore: string; letterGrade: string; remarks: string }>
  ) {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveDraftGradesAction({
        offeringId,
        entries: rows.map((r) => ({
          registrationId: r.registrationId,
          numericScore: r.numericScore.trim() === "" ? null : Number(r.numericScore),
          letterGrade: r.letterGrade.trim() === "" ? null : r.letterGrade.trim(),
          remarks: r.remarks.trim() === "" ? null : r.remarks.trim(),
        })),
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  if (rows.length === 0) {
    return (
      <Card className="bg-surface">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No students are currently registered for this offering.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Registered Student Roster</CardTitle>
            <CardDescription>
              Only students with REGISTERED status can receive grades. Draft
              grades stay hidden from students until approved and published.
            </CardDescription>
          </div>
          {missingCount > 0 ? (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
              {missingCount} missing grade{missingCount === 1 ? "" : "s"}
            </span>
          ) : (
            <span className="rounded-full bg-success px-3 py-1 text-xs font-medium text-success-foreground">
              All grades entered
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="overflow-x-auto rounded-md border border-border">
            <Table>
              <TableHeader className="bg-surface">
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead className="w-28">Score (0–100)</TableHead>
                  <TableHead className="w-32">Letter Grade</TableHead>
                  <TableHead>Remarks</TableHead>
                  <TableHead>State</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, idx) => {
                  const isMissing =
                    !row.letterGrade.trim() && !row.numericScore.trim();
                  return (
                    <TableRow
                      key={row.registrationId}
                      className={isMissing ? "bg-amber-50/70" : undefined}
                    >
                      <TableCell className="font-medium">
                        {row.studentName}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {row.studentId}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          min={0}
                          max={100}
                          value={row.numericScore}
                          disabled={!canEdit || isPending}
                          aria-label={`Score for ${row.studentName}`}
                          onChange={(e) =>
                            updateRow(idx, { numericScore: e.target.value })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <select
                          aria-label={`Letter grade for ${row.studentName}`}
                          value={row.letterGrade}
                          disabled={!canEdit || isPending}
                          onChange={(e) =>
                            updateRow(idx, { letterGrade: e.target.value })
                          }
                          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm disabled:opacity-60"
                        >
                          <option value="">—</option>
                          {letters.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell>
                        <Input
                          value={row.remarks}
                          disabled={!canEdit || isPending}
                          placeholder="Optional"
                          aria-label={`Remarks for ${row.studentName}`}
                          onChange={(e) =>
                            updateRow(idx, { remarks: e.target.value })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        {isMissing ? (
                          <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-medium text-amber-950">
                            Missing
                          </span>
                        ) : (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            Entered
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {canEdit && (
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving drafts…" : "Save Draft Grades"}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
