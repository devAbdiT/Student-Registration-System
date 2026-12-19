import { ProfileSummaryCard } from "@/components/dashboard/profile-summary-card";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { getUserProfileDetails } from "@/lib/profile";

export default async function StudentDashboardPage() {
  const user = await requirePageRole("STUDENT");
  const profile = await getUserProfileDetails(user.id);

  return (
    <PageContainer
      title={`Welcome, ${user.name}`}
      description="Student dashboard overview. Course registration, schedule, add/drop, and grades will appear here as they are built."
    >
      {profile && <ProfileSummaryCard profile={profile} />}
    </PageContainer>
  );
}
