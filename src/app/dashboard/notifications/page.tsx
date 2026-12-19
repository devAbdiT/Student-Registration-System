import { PageContainer } from "@/components/layout/page-container";
import { NotificationsList } from "@/components/shared/notifications-list";
import { requirePageUser } from "@/lib/permissions";
import { getUserNotifications } from "@/lib/services/notifications";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";

export default async function NotificationsPage() {
  const user = await requirePageUser();
  const rows = await getUserNotifications(user.id);

  return (
    <PageContainer
      title="Notifications"
      description="In-app updates about your registrations, add/drop requests, and account."
    >
      <NotificationsList
        items={rows.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          link: n.link,
          isRead: n.isRead,
          createdAtLabel: formatEthiopianDateTime(n.createdAt),
        }))}
      />
    </PageContainer>
  );
}
