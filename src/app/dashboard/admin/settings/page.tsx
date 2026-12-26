import { SettingsRolloverManager } from "@/components/admin/settings-rollover-manager";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function AdminSettingsPage() {
  await requirePageRole("ADMIN");

  const [semesters, bannerSetting] = await Promise.all([
    prisma.semester.findMany({
      orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
      select: { id: true, name: true, isActive: true },
    }),
    prisma.systemSetting.findUnique({
      where: { key: "maintenance_banner" },
      select: { value: true },
    }),
  ]);

  const initialBanner =
    typeof bannerSetting?.value === "string" ? bannerSetting.value : "";

  return (
    <PageContainer
      title="System Settings & Rollover"
      description="Configure maintenance banner, semester rollover dry-run wizard, and exportable audit logs. Note: confirm personal data export/deletion retention laws with a legal adviser."
      actions={
        <Button asChild variant="outline">
          <a href="/api/admin/logs/export">Export Activity Logs CSV</a>
        </Button>
      }
    >
      <SettingsRolloverManager
        semesters={semesters}
        initialBanner={initialBanner}
      />
    </PageContainer>
  );
}
