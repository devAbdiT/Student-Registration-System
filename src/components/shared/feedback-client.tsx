"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { submitFeedbackAction } from "@/actions/feedback";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FEEDBACK_CATEGORIES } from "@/lib/validations/feedback";
import type { FeedbackStatus } from "@/generated/prisma/client";

export interface UserFeedbackRow {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: FeedbackStatus;
  createdAtLabel: string;
  responses: Array<{
    id: string;
    message: string;
    createdAtLabel: string;
    responderName: string;
  }>;
}

function statusBadge(status: FeedbackStatus): string {
  switch (status) {
    case "RESOLVED":
      return "bg-success text-success-foreground";
    case "RESPONDED":
    case "UNDER_REVIEW":
      return "bg-accent text-accent-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function FeedbackClient({ items }: { items: UserFeedbackRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subject, setSubject] = useState("");
  const [category, setCategory] =
    useState<(typeof FEEDBACK_CATEGORIES)[number]>("REGISTRATION");
  const [message, setMessage] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const res = await submitFeedbackAction({ subject, category, message });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setSubject("");
      setMessage("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Submit Feedback</CardTitle>
          <CardDescription>
            Share questions, issues, or suggestions with the Registrar office.
            Only you and authorized staff can view your submissions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="fb-subject" className="text-xs font-medium">
                  Subject (max 150)
                </label>
                <Input
                  id="fb-subject"
                  maxLength={150}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Short summary of your feedback"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="fb-category" className="text-xs font-medium">
                  Category
                </label>
                <select
                  id="fb-category"
                  value={category}
                  onChange={(e) =>
                    setCategory(
                      e.target.value as (typeof FEEDBACK_CATEGORIES)[number]
                    )
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="fb-message" className="text-xs font-medium">
                Message ({message.length}/2000)
              </label>
              <textarea
                id="fb-message"
                rows={4}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your issue or feedback in detail…"
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                required
              />
            </div>

            <Button type="submit" disabled={isPending}>
              {isPending ? "Submitting…" : "Submit Feedback"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My Submissions</CardTitle>
          <CardDescription>
            Your feedback history and all staff responses.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              You have not submitted any feedback yet.
            </p>
          ) : (
            items.map((item) => (
              <article
                key={item.id}
                className="space-y-3 rounded-md border border-border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-foreground">
                      {item.subject}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {item.category} · {item.createdAtLabel} EAT
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge(item.status)}`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="whitespace-pre-line text-sm text-foreground">
                  {item.message}
                </p>

                {item.responses.length > 0 && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <p className="text-xs font-semibold text-muted-foreground">
                      Responses ({item.responses.length})
                    </p>
                    {item.responses.map((resp) => (
                      <div
                        key={resp.id}
                        className="rounded-md bg-surface p-3 text-sm"
                      >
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
              </article>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
