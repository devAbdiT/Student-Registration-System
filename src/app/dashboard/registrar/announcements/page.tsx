import { PageContainer } from "@/components/layout/page-container";
import { AnnouncementManager } from "@/components/registrar/announcement-manager";
import { requirePageRole } from "@/lib/permissions";
import { getAllAnnouncementsForManager } from "@/lib/services/announcements";
import {
  formatEthiopianDateTime,
  toAddisAbabaInputValue,
} from "@/lib/services/registration-window";

export default async function RegistrarAnnouncementsPage() {
  await requirePageRole(["REGISTRAR", "ADMIN"]);
  const rows = await getAllAnnouncementsForManager();

  return (
    <PageContainer
      title="Announcements"
      description="Create, preview, save drafts, publish, archive, and delete draft announcements."
    >
      <AnnouncementManager
        items={rows.map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          priority: a.priority,
          targetRole: a.targetRole,
          status: a.status,
          expiresInput: toAddisAbabaInputValue(a.expiresAt),
          expiresLabel: a.expiresAt
            ? formatEthiopianDateTime(a.expiresAt)
            : null,
          publishedLabel: a.publishedAt
            ? formatEthiopianDateTime(a.publishedAt)
            : null,
          authorName: a.author.name,
        }))}
      />
    </PageContainer>
  );
}
