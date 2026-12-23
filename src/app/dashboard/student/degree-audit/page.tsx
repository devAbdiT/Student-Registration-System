import { PageContainer } from "@/components/layout/page-container";
import { DegreeAuditView } from "@/components/shared/degree-audit-view";
import { requirePageRole } from "@/lib/permissions";
import { getDegreeAuditForStudentUser } from "@/lib/services/academic-rules";

export default async function StudentDegreeAuditPage() {
  const user = await requirePageRole("STUDENT");
  const data = await getDegreeAuditForStudentUser(user.id);

  return (
    <PageContainer
      title="Degree Audit"
      description="Track completed, in-progress, and remaining curriculum requirements for your program."
    >
      {data ? (
        <DegreeAuditView
          programName={data.student.programName}
          programCode={data.student.programCode}
          curriculumLabel={data.student.curriculumLabel}
          totalCreditsRequired={data.student.totalCreditsRequired}
          audit={data.audit}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          No student profile is linked to your account yet.
        </p>
      )}
    </PageContainer>
  );
}
