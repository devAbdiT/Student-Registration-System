import { redirect } from "next/navigation";
import { RoleDashboardPlaceholder } from "@/components/dashboard/role-dashboard-placeholder";
import { getRoleDashboardPath, getServerSession } from "@/lib/session";

export default async function StudentDashboardPage() {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "STUDENT") {
    redirect(getRoleDashboardPath(user.role));
  }

  return (
    <RoleDashboardPlaceholder
      title="Student Dashboard"
      description="Course registration, schedule, add/drop requests, and grades."
      user={user}
    />
  );
}
