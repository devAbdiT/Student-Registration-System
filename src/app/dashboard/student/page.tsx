import { RoleDashboardPlaceholder } from "@/components/dashboard/role-dashboard-placeholder";
import { requirePageRole } from "@/lib/permissions";

export default async function StudentDashboardPage() {
  const user = await requirePageRole("STUDENT");

  return (
    <RoleDashboardPlaceholder
      title="Student Dashboard"
      description="Course registration, schedule, add/drop requests, and grades."
      user={user}
    />
  );
}
