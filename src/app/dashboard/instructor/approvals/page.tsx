import { ApprovalsQueue } from "@/components/instructor/approvals-queue";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { getAddDropApprovalQueue } from "@/lib/services/add-drop-approvals";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";

export default async function AddDropApprovalsPage() {
  const actor = await requirePageRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
  const { advisorQueue, headQueue } = await getAddDropApprovalQueue(actor);

  return (
    <PageContainer
      title="Add / Drop Approvals"
      description="Two-level approval workflow: Advisor review first, then Department Head final approval."
    >
      <ApprovalsQueue
        advisorQueue={advisorQueue.map((r) => ({
          id: r.id,
          type: r.type,
          reason: r.reason,
          studentName: r.student.user.name,
          studentId: r.student.user.institutionalId ?? "—",
          departmentCode: r.student.department.code,
          courseLabel: `${r.offering.course.code} Sec ${r.offering.section} — ${r.offering.course.title}`,
          submittedAtLabel: formatEthiopianDateTime(r.submittedAt),
        }))}
        headQueue={headQueue.map((r) => ({
          id: r.id,
          type: r.type,
          reason: r.reason,
          studentName: r.student.user.name,
          studentId: r.student.user.institutionalId ?? "—",
          departmentCode: r.student.department.code,
          courseLabel: `${r.offering.course.code} Sec ${r.offering.section} — ${r.offering.course.title}`,
          submittedAtLabel: formatEthiopianDateTime(r.submittedAt),
          advisorNote: r.approvals[0]
            ? `${r.approvals[0].approver.name}${
                r.approvals[0].comment ? `: ${r.approvals[0].comment}` : ""
              }`
            : null,
        }))}
      />
    </PageContainer>
  );
}
