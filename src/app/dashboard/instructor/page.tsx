import { ProfileSummaryCard } from "@/components/dashboard/profile-summary-card";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { getUserProfileDetails } from "@/lib/profile";

export default async function InstructorDashboardPage() {
  const user = await requirePageRole("INSTRUCTOR");
  const profile = await getUserProfileDetails(user.id);

  return (
    <PageContainer
      title={`Welcome, ${user.name}`}
      description="Instructor dashboard overview. Assigned courses, rosters, grade entry, and advising tools will appear here as they are built."
    >
      {profile && <ProfileSummaryCard profile={profile} />}
    </PageContainer>
  );
}
