import { GradeSheetsReview } from "@/components/instructor/grade-sheets-review";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { getGradeSheetReviewQueue } from "@/lib/services/grade-workflow";

export default async function GradeSheetsReviewPage() {
  const actor = await requirePageRole(["INSTRUCTOR", "REGISTRAR", "ADMIN"]);
  const queue = await getGradeSheetReviewQueue(actor);

  return (
    <PageContainer
      title="Grade Sheets & Approvals"
      description="Approve or return submitted grade sheets, publish approved sheets, and review post-publish grade change requests."
    >
      <GradeSheetsReview
        submittedSheets={queue.submittedSheets.map((s) => ({
          id: s.id,
          courseLabel: `${s.offering.course.code} Sec ${s.offering.section} — ${s.offering.course.title}`,
          semesterName: s.offering.semester.name,
          deptCode: s.offering.course.department.code,
          submittedByName: s.submittedBy?.user.name ?? "Instructor",
          gradeCount: s._count.grades,
        }))}
        approvedSheets={queue.approvedSheets.map((s) => ({
          id: s.id,
          courseLabel: `${s.offering.course.code} Sec ${s.offering.section} — ${s.offering.course.title}`,
          semesterName: s.offering.semester.name,
          deptCode: s.offering.course.department.code,
          approvedByName: s.approvedBy?.name ?? "Department Head",
          gradeCount: s._count.grades,
        }))}
        pendingChanges={queue.pendingChanges.map((c) => ({
          id: c.id,
          studentLabel: `${c.grade.registration.student.user.name} (${c.grade.registration.student.user.institutionalId ?? "—"})`,
          courseLabel: `${c.grade.registration.offering.course.code} Sec ${c.grade.registration.offering.section}`,
          previousLetter: c.previousLetter ?? "—",
          newLetter: c.newLetter,
          reason: c.reason,
          requestedByName: c.requestedBy.name,
        }))}
        canPublish={queue.canPublish}
      />
    </PageContainer>
  );
}
