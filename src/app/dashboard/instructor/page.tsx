import { redirect } from "next/navigation";
import { RoleDashboardPlaceholder } from "@/components/dashboard/role-dashboard-placeholder";
import { getRoleDashboardPath, getServerSession } from "@/lib/session";

export default async function InstructorDashboardPage() {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "INSTRUCTOR") {
    redirect(getRoleDashboardPath(user.role));
  }

  return (
    <RoleDashboardPlaceholder
      title="Instructor Dashboard"
      description="Assigned courses, rosters, grade entry, and advising."
      user={user}
    />
  );
}
