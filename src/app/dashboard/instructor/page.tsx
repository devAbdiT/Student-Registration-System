import { RoleDashboardPlaceholder } from "@/components/dashboard/role-dashboard-placeholder";
import { requirePageRole } from "@/lib/permissions";

export default async function InstructorDashboardPage() {
  const user = await requirePageRole("INSTRUCTOR");

  return (
    <RoleDashboardPlaceholder
      title="Instructor Dashboard"
      description="Assigned courses, rosters, grade entry, and advising."
      user={user}
    />
  );
}
