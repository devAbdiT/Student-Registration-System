import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GradeRosterEditor } from "@/components/instructor/grade-roster-editor";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { AuthorizationError, requirePageRole } from "@/lib/permissions";
import { getOfferingRosterForGrading } from "@/lib/services/grades";

export default async function OfferingGradesPage({
  params,
}: {
  params: Promise<{ offeringId: string }>;
}) {
  const actor = await requirePageRole(["INSTRUCTOR", "ADMIN", "REGISTRAR"]);
  const { offeringId } = await params;

  let data;
  try {
    data = await getOfferingRosterForGrading({ actor, offeringId });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      redirect("/dashboard/instructor/offerings");
    }
    throw error;
  }

  if (!data) {
    notFound();
  }

  const letters = data.scale?.bands.map((b) => b.letter) ?? [];

  return (
    <PageContainer
      title={`Grades — ${data.offering.code} (${data.offering.section})`}
      description={`${data.offering.title} · ${data.offering.semesterName} · Sheet status: ${
        data.gradeSheet?.status ?? "DRAFT"
      }`}
      actions={
        <Button asChild variant="outline">
          <Link href="/dashboard/instructor/offerings">Back to Offerings</Link>
        </Button>
      }
    >
      <div className="space-y-4">
        {data.gradeSheet?.returnReason && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <p className="font-semibold">Returned for revision</p>
            <p>{data.gradeSheet.returnReason}</p>
          </div>
        )}

        <GradeRosterEditor
          offeringId={data.offering.id}
          sheetStatus={data.gradeSheet?.status ?? "DRAFT"}
          canEdit={data.canEdit}
          letters={letters}
          initialRoster={data.roster}
        />
      </div>
    </PageContainer>
  );
}
