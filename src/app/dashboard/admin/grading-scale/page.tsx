import { GradingScaleManager } from "@/components/admin/grading-scale-manager";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { getGradingScalesWithBands } from "@/lib/services/grades";

export default async function AdminGradingScalePage() {
  await requirePageRole("ADMIN");
  const scales = await getGradingScalesWithBands();

  return (
    <PageContainer
      title="Grading Scale Configuration"
      description="Manage letter grades, score ranges, grade points, and pass/fail flags (demo values)."
    >
      <GradingScaleManager scales={scales} />
    </PageContainer>
  );
}
