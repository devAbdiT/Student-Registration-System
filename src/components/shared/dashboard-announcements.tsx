import { connection } from "next/server";
import { AnnouncementsBanner } from "@/components/shared/announcements-banner";
import type { UserRole } from "@/generated/prisma/client";
import { getActiveAnnouncements } from "@/lib/services/announcements";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";

export async function DashboardAnnouncements({
  role,
}: {
  role: UserRole | null;
}) {
  await connection();
  let items = [] as Awaited<ReturnType<typeof getActiveAnnouncements>>;
  try {
    items = await getActiveAnnouncements({ role, limit: 5 });
  } catch {
    return null;
  }

  return (
    <AnnouncementsBanner
      items={items.map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        priority: a.priority,
        publishedLabel: a.publishedAt
          ? formatEthiopianDateTime(a.publishedAt)
          : null,
        expiresLabel: a.expiresAt ? formatEthiopianDateTime(a.expiresAt) : null,
      }))}
    />
  );
}
