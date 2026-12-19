import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { FeedbackReviewManager } from "@/components/registrar/feedback-review-manager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requirePageRole } from "@/lib/permissions";
import { getRegistrarFeedbackList } from "@/lib/services/feedback";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
} from "@/lib/validations/feedback";

export default async function RegistrarFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string }>;
}) {
  await requirePageRole(["REGISTRAR", "ADMIN"]);
  const params = await searchParams;
  const rows = await getRegistrarFeedbackList({
    q: params.q,
    category: params.category,
    status: params.status,
  });

  return (
    <PageContainer
      title="Feedback Inbox"
      description="Search, filter, reply to, and update the status of user feedback submissions."
    >
      <div className="space-y-6">
        <form
          method="GET"
          action="/dashboard/registrar/feedback"
          className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Search subject, message, or user…"
            aria-label="Search feedback"
          />
          <select
            name="category"
            defaultValue={params.category ?? ""}
            aria-label="Filter by category"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All categories</option>
            {FEEDBACK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            name="status"
            defaultValue={params.status ?? ""}
            aria-label="Filter by status"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All statuses</option>
            {FEEDBACK_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="flex-1">
              Filter
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/registrar/feedback">Reset</Link>
            </Button>
          </div>
        </form>

        <FeedbackReviewManager
          items={rows.map((f) => ({
            id: f.id,
            subject: f.subject,
            category: f.category,
            message: f.message,
            status: f.status,
            createdAtLabel: formatEthiopianDateTime(f.createdAt),
            authorName: f.author.name,
            authorEmail: f.author.email,
            authorRole: f.author.role,
            responses: f.responses.map((r) => ({
              id: r.id,
              message: r.message,
              createdAtLabel: formatEthiopianDateTime(r.createdAt),
              responderName: r.responder.name,
            })),
          }))}
        />
      </div>
    </PageContainer>
  );
}
