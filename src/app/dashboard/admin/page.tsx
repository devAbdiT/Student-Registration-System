import { redirect } from "next/navigation";
import { RoleDashboardPlaceholder } from "@/components/dashboard/role-dashboard-placeholder";
import { getRoleDashboardPath, getServerSession } from "@/lib/session";

export default async function AdminDashboardPage() {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect(getRoleDashboardPath(user.role));
  }

  return (
    <RoleDashboardPlaceholder
      title="Administrator Dashboard"
      description="Departments, academic years, semesters, user activation, and logs."
      user={user}
    />
  );
}
