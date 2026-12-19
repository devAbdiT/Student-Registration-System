"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  replyToFeedbackAction,
  updateFeedbackStatusAction,
} from "@/actions/feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FEEDBACK_STATUSES } from "@/lib/validations/feedback";
import type { FeedbackStatus } from "@/generated/prisma/client";

export interface RegistrarFeedbackRow {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: FeedbackStatus;
  createdAtLabel: string;
  authorName: string;
  authorEmail: string;
  authorRole: string;
  responses: Array<{
    id: string;
    message: string;
    createdAtLabel: string;
    responderName: string;
  }>;
}

function FeedbackReviewCard({ item }: { item: RegistrarFeedbackRow }) {
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleReply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await replyToFeedbackAction({
        feedbackId: item.id,
        message: reply,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setReply("");
      router.refresh();
    });
  }

  function handleStatusChange(nextStatus: FeedbackStatus) {
    startTransition(async () => {
      const res = await updateFeedbackStatusAction({
        feedbackId: item.id,
        status: nextStatus,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardContent className="space-y-4 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground">{item.subject}</h3>
            <p className="text-xs text-muted-foreground">
              {item.authorName} ({item.authorEmail} · {item.authorRole}) ·{" "}
              {item.category} · {item.createdAtLabel} EAT
            </p>
          </div>
          <select
            aria-label={`Status for ${item.subject}`}
            value={item.status}
            disabled={isPending}
            onChange={(e) =>
              handleStatusChange(e.target.value as FeedbackStatus)
            }
            className="h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
          >
            {FEEDBACK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <p className="whitespace-pre-line text-sm text-foreground">
          {item.message}
        </p>

        {item.responses.length > 0 && (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-semibold text-muted-foreground">
              All Responses ({item.responses.length})
            </p>
            {item.responses.map((resp) => (
              <div key={resp.id} className="rounded-md bg-surface p-3 text-sm">
                <p className="whitespace-pre-line text-foreground">
                  {resp.message}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {resp.responderName} · {resp.createdAtLabel} EAT
                </p>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleReply} className="flex flex-wrap gap-2 pt-2">
          <Input
            placeholder="Write a response (all previous replies are kept)…"
            maxLength={2000}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            disabled={isPending}
            className="min-w-[240px] flex-1"
            required
          />
          <Button type="submit" size="sm" disabled={isPending}>
            {isPending ? "Sending…" : "Send Reply"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function FeedbackReviewManager({
  items,
}: {
  items: RegistrarFeedbackRow[];
}) {
  if (items.length === 0) {
    return (
      <Card className="bg-surface">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No feedback submissions match your filters.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <FeedbackReviewCard key={item.id} item={item} />
      ))}
    </div>
  );
}
