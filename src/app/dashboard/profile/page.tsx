import { ProfileSummaryCard } from "@/components/dashboard/profile-summary-card";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageUser } from "@/lib/permissions";
import { getUserProfileDetails } from "@/lib/profile";

export default async function ProfilePage() {
  const user = await requirePageUser();
  const profile = await getUserProfileDetails(user.id);

  return (
    <PageContainer
      title="My Profile"
      description="View your institutional account information."
    >
      {profile ? (
        <ProfileSummaryCard profile={profile} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Profile details could not be loaded.
        </p>
      )}
    </PageContainer>
  );
}
