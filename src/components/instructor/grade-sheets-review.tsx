"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  publishGradeSheetAction,
  reviewGradeChangeAction,
  reviewGradeSheetAction,
} from "@/actions/grade-workflow";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface SubmittedSheetItem {
  id: string;
  courseLabel: string;
  semesterName: string;
  deptCode: string;
  submittedByName: string;
  gradeCount: number;
}

export interface ApprovedSheetItem {
  id: string;
  courseLabel: string;
  semesterName: string;
  deptCode: string;
  approvedByName: string;
  gradeCount: number;
}

export interface PendingGradeChangeItem {
  id: string;
  studentLabel: string;
  courseLabel: string;
  previousLetter: string;
  newLetter: string;
  reason: string;
  requestedByName: string;
}

function SubmittedCard({ item }: { item: SubmittedSheetItem }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [isPending, startTransition] = useTransition();

  function review(decision: "APPROVE" | "RETURN") {
    startTransition(async () => {
      const res = await reviewGradeSheetAction({
        gradeSheetId: item.id,
        decision,
        comment: comment || undefined,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setComment("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-md border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-foreground">{item.courseLabel}</p>
          <p className="text-sm text-muted-foreground">
            {item.deptCode} · {item.semesterName} · {item.gradeCount} grade(s) ·
            Submitted by {item.submittedByName}
          </p>
        </div>
        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
          SUBMITTED
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Comment (required if returning)…"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={isPending}
          className="min-w-[220px] flex-1"
        />
        <Button size="sm" disabled={isPending} onClick={() => review("APPROVE")}>
          Approve
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={isPending}
          onClick={() => review("RETURN")}
        >
          Return
        </Button>
      </div>
    </div>
  );
}

export function GradeSheetsReview({
  submittedSheets,
  approvedSheets,
  pendingChanges,
  canPublish,
}: {
  submittedSheets: SubmittedSheetItem[];
  approvedSheets: ApprovedSheetItem[];
  pendingChanges: PendingGradeChangeItem[];
  canPublish: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Submitted Grade Sheets (Department Head Review)</CardTitle>
          <CardDescription>
            Approve submitted sheets or return them with a comment for revision.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {submittedSheets.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No grade sheets are awaiting review.
            </p>
          ) : (
            submittedSheets.map((item) => (
              <SubmittedCard key={item.id} item={item} />
            ))
          )}
        </CardContent>
      </Card>

      {canPublish && (
        <Card>
          <CardHeader>
            <CardTitle>Approved Grade Sheets (Ready to Publish)</CardTitle>
            <CardDescription>
              Publishing makes grades visible to students and enables
              prerequisite checks.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {approvedSheets.length === 0 ? (
              <p className="py-4 text-sm text-muted-foreground">
                No approved grade sheets are waiting to be published.
              </p>
            ) : (
              approvedSheets.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-4"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {item.courseLabel}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {item.deptCode} · {item.semesterName} · {item.gradeCount}{" "}
                      grade(s) · Approved by {item.approvedByName}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await publishGradeSheetAction({
                          gradeSheetId: item.id,
                        });
                        if (!res.ok) {
                          toast.error(res.error);
                          return;
                        }
                        toast.success(res.message);
                        router.refresh();
                      })
                    }
                  >
                    Publish Grades
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Pending Grade Change Requests</CardTitle>
          <CardDescription>
            Corrections to published grades require approval and keep an audit
            record.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {pendingChanges.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No pending grade change requests.
            </p>
          ) : (
            pendingChanges.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-4"
              >
                <div className="space-y-1 text-sm">
                  <p className="font-semibold text-foreground">
                    {item.studentLabel} — {item.courseLabel} (
                    {item.previousLetter} → {item.newLetter})
                  </p>
                  <p className="text-muted-foreground">
                    Reason: {item.reason} · Requested by {item.requestedByName}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await reviewGradeChangeAction({
                          gradeChangeId: item.id,
                          decision: "APPROVE",
                        });
                        if (!res.ok) {
                          toast.error(res.error);
                          return;
                        }
                        toast.success(res.message);
                        router.refresh();
                      })
                    }
                  >
                    Approve Change
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await reviewGradeChangeAction({
                          gradeChangeId: item.id,
                          decision: "REJECT",
                        });
                        if (!res.ok) {
                          toast.error(res.error);
                          return;
                        }
                        toast.success(res.message);
                        router.refresh();
                      })
                    }
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
