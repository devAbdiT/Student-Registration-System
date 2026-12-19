import { ProfileSummaryCard } from "@/components/dashboard/profile-summary-card";
import { PageContainer } from "@/components/layout/page-container";
import { DashboardAnnouncements } from "@/components/shared/dashboard-announcements";
import { requirePageRole } from "@/lib/permissions";
import { getUserProfileDetails } from "@/lib/profile";

export default async function RegistrarDashboardPage() {
  const user = await requirePageRole("REGISTRAR");
  const profile = await getUserProfileDetails(user.id);

  return (
    <PageContainer
      title={`Welcome, ${user.name}`}
      description="Registrar dashboard overview. Registration review, holds, grade publishing, and academic calendar tools will appear here as they are built."
    >
      <div className="space-y-6">
        <DashboardAnnouncements role="REGISTRAR" />
        {profile && <ProfileSummaryCard profile={profile} />}
      </div>
    </PageContainer>
  );
}
