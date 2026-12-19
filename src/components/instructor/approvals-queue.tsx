"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { reviewAddDropAction } from "@/actions/add-drop-approvals";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface ApprovalQueueItem {
  id: string;
  type: "ADD" | "DROP";
  reason: string;
  studentName: string;
  studentId: string;
  departmentCode: string;
  courseLabel: string;
  submittedAtLabel: string;
  advisorNote?: string | null;
}

function ReviewCard({
  item,
  stage,
}: {
  item: ApprovalQueueItem;
  stage: "ADVISOR" | "DEPARTMENT_HEAD";
}) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [isPending, startTransition] = useTransition();

  function submit(decision: "APPROVED" | "REJECTED") {
    startTransition(async () => {
      const res = await reviewAddDropAction({
        requestId: item.id,
        stage,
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
          <p className="font-semibold text-foreground">
            {item.type}: {item.courseLabel}
          </p>
          <p className="text-sm text-muted-foreground">
            {item.studentName} ({item.studentId}) · {item.departmentCode} ·{" "}
            {item.submittedAtLabel} EAT
          </p>
        </div>
        <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
          {stage === "ADVISOR" ? "PENDING_ADVISOR" : "PENDING_HEAD"}
        </span>
      </div>
      <p className="text-sm text-foreground">
        <span className="font-medium">Student reason:</span> {item.reason}
      </p>
      {item.advisorNote && (
        <p className="text-xs text-muted-foreground">
          <span className="font-medium">Advisor note:</span> {item.advisorNote}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Comment (required if rejecting)…"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={isPending}
          className="min-w-[220px] flex-1"
        />
        <Button
          type="button"
          size="sm"
          disabled={isPending}
          onClick={() => submit("APPROVED")}
        >
          Approve
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={isPending}
          onClick={() => submit("REJECTED")}
        >
          Reject
        </Button>
      </div>
    </div>
  );
}

export function ApprovalsQueue({
  advisorQueue,
  headQueue,
}: {
  advisorQueue: ApprovalQueueItem[];
  headQueue: ApprovalQueueItem[];
}) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Stage 1 — Advisor Review Queue</CardTitle>
          <CardDescription>
            Requests from your assigned advisees awaiting advisor approval.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {advisorQueue.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No requests are currently awaiting your advisor review.
            </p>
          ) : (
            advisorQueue.map((item) => (
              <ReviewCard key={item.id} item={item} stage="ADVISOR" />
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Stage 2 — Department Head Final Approval Queue</CardTitle>
          <CardDescription>
            Requests already approved by an advisor. Final approval re-checks
            all rules and updates registration in one transaction.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {headQueue.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No requests are currently awaiting department head approval.
            </p>
          ) : (
            headQueue.map((item) => (
              <ReviewCard key={item.id} item={item} stage="DEPARTMENT_HEAD" />
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
