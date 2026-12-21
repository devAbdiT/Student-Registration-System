import { ProfileSummaryCard } from "@/components/dashboard/profile-summary-card";
import { PageContainer } from "@/components/layout/page-container";
import { DashboardAnnouncements } from "@/components/shared/dashboard-announcements";
import { StatsOverviewCards } from "@/components/shared/stats-overview-cards";
import { requirePageRole } from "@/lib/permissions";
import { getUserProfileDetails } from "@/lib/profile";
import { getDashboardStatistics } from "@/lib/services/reports";

export default async function RegistrarDashboardPage() {
  const user = await requirePageRole("REGISTRAR");
  const [profile, stats] = await Promise.all([
    getUserProfileDetails(user.id),
    getDashboardStatistics(),
  ]);

  return (
    <PageContainer
      title={`Welcome, ${user.name}`}
      description="Registrar dashboard overview with live institutional counts."
    >
      <div className="space-y-6">
        <DashboardAnnouncements role="REGISTRAR" />
        <StatsOverviewCards stats={stats} />
        {profile && <ProfileSummaryCard profile={profile} />}
      </div>
    </PageContainer>
  );
}
