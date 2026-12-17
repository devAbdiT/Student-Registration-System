import { redirect } from "next/navigation";
import { RoleDashboardPlaceholder } from "@/components/dashboard/role-dashboard-placeholder";
import { getRoleDashboardPath, getServerSession } from "@/lib/session";

export default async function RegistrarDashboardPage() {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "REGISTRAR") {
    redirect(getRoleDashboardPath(user.role));
  }

  return (
    <RoleDashboardPlaceholder
      title="Registrar Dashboard"
      description="Registration review, holds, grade publishing, and academic calendar."
      user={user}
    />
  );
}
