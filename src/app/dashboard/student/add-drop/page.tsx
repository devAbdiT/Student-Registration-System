import { PageContainer } from "@/components/layout/page-container";
import { AddDropManager } from "@/components/student/add-drop-manager";
import { requirePageRole } from "@/lib/permissions";
import { getStudentAddDropPageData } from "@/lib/services/add-drop";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";

export default async function StudentAddDropPage() {
  const user = await requirePageRole("STUDENT");
  const { windowStatus, addableOfferings, droppableOfferings, requests } =
    await getStudentAddDropPageData(user.id);

  return (
    <PageContainer
      title="Add / Drop Requests"
      description="Submit and track add or drop requests during the official add/drop window (Africa/Addis_Ababa)."
    >
      <div className="space-y-6">
        {!windowStatus.addDrop.isOpen ? (
          <div
            role="status"
            className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <p className="font-semibold">Add / drop window is closed</p>
            <p className="mt-1">{windowStatus.addDrop.reason}</p>
          </div>
        ) : (
          <div
            role="status"
            className="rounded-md border border-success/30 bg-success/10 p-4 text-sm text-success"
          >
            <p className="font-semibold">Add / drop window is open</p>
            <p className="mt-1">{windowStatus.addDrop.reason}</p>
          </div>
        )}

        <AddDropManager
          isWindowOpen={windowStatus.addDrop.isOpen}
          addableOfferings={addableOfferings}
          droppableOfferings={droppableOfferings}
          requests={requests.map((r) => ({
            id: r.id,
            type: r.type,
            status: r.status,
            reason: r.reason,
            courseLabel: r.courseLabel,
            semesterName: r.semesterName,
            submittedAtLabel: formatEthiopianDateTime(r.submittedAt),
          }))}
        />
      </div>
    </PageContainer>
  );
}
