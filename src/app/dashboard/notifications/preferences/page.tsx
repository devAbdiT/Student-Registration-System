import { PageContainer } from "@/components/layout/page-container";
import { NotificationPreferencesForm } from "@/components/shared/notification-preferences-form";
import { requirePageUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function NotificationPreferencesPage() {
  const user = await requirePageUser();
  const prefs = await prisma.notificationPreference.findMany({
    where: { userId: user.id },
    select: { eventType: true, channel: true, enabled: true },
  });

  return (
    <PageContainer
      title="Notification Preferences"
      description="Choose how you want to be notified for each academic event (In-App, Email, SMS)."
    >
      <NotificationPreferencesForm initialPreferences={prefs} />
    </PageContainer>
  );
}
