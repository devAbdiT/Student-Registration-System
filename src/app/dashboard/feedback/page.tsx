import { PageContainer } from "@/components/layout/page-container";
import { FeedbackClient } from "@/components/shared/feedback-client";
import { requirePageUser } from "@/lib/permissions";
import { getUserFeedbackSubmissions } from "@/lib/services/feedback";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";

export default async function FeedbackPage() {
  const user = await requirePageUser();
  const rows = await getUserFeedbackSubmissions(user.id);

  return (
    <PageContainer
      title="Feedback"
      description="Submit feedback and view responses to your own submissions."
    >
      <FeedbackClient
        items={rows.map((f) => ({
          id: f.id,
          subject: f.subject,
          category: f.category,
          message: f.message,
          status: f.status,
          createdAtLabel: formatEthiopianDateTime(f.createdAt),
          responses: f.responses.map((r) => ({
            id: r.id,
            message: r.message,
            createdAtLabel: formatEthiopianDateTime(r.createdAt),
            responderName: r.responder.name,
          })),
        }))}
      />
    </PageContainer>
  );
}
