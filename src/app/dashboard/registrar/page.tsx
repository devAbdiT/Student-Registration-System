import { RoleDashboardPlaceholder } from "@/components/dashboard/role-dashboard-placeholder";
import { requirePageRole } from "@/lib/permissions";

export default async function RegistrarDashboardPage() {
  const user = await requirePageRole("REGISTRAR");

  return (
    <RoleDashboardPlaceholder
      title="Registrar Dashboard"
      description="Registration review, holds, grade publishing, and academic calendar."
      user={user}
    />
  );
}
