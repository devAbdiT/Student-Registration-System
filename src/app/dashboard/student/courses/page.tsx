import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { CourseSelectionChecker } from "@/components/student/course-selection-checker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { requirePageRole } from "@/lib/permissions";
import { getStudentAvailableOfferings } from "@/lib/services/available-courses";

export default async function StudentAvailableCoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const user = await requirePageRole("STUDENT");
  const { q = "" } = await searchParams;
  const { studentProfile, windowStatus, offerings, emptyReason } =
    await getStudentAvailableOfferings(user.id, q);

  const description = studentProfile
    ? `${studentProfile.department.name} (${studentProfile.department.code}) · Year ${studentProfile.yearLevel}${
        windowStatus.semester ? ` · ${windowStatus.semester.name}` : ""
      }`
    : "Browse active-semester course offerings available for your department.";

  return (
    <PageContainer title="Available Courses" description={description}>
      <div className="space-y-6">
        {/* Registration window banner */}
        {!windowStatus.registration.isOpen ? (
          <div
            role="status"
            className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <p className="font-semibold">Registration is currently closed</p>
            <p className="mt-1">{windowStatus.registration.reason}</p>
          </div>
        ) : (
          <div
            role="status"
            className="rounded-md border border-success/30 bg-success/10 p-4 text-sm text-success"
          >
            <p className="font-semibold">Registration is open</p>
            <p className="mt-1">{windowStatus.registration.reason}</p>
          </div>
        )}

        {/* Search form */}
        {studentProfile && windowStatus.semester && (
          <form
            method="GET"
            action="/dashboard/student/courses"
            className="flex flex-wrap gap-2"
          >
            <Input
              name="q"
              defaultValue={q}
              placeholder="Search by course code or title…"
              aria-label="Search courses"
              className="max-w-sm"
            />
            <Button type="submit">Search</Button>
            {q && (
              <Button variant="outline" asChild>
                <Link href="/dashboard/student/courses">Clear</Link>
              </Button>
            )}
          </form>
        )}

        {/* Empty state or Selection Checker */}
        {emptyReason ? (
          <Card className="bg-surface">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              {emptyReason}
            </CardContent>
          </Card>
        ) : (
          <CourseSelectionChecker
            offerings={offerings}
            maxCredits={windowStatus.policy?.maxCredits ?? null}
          />
        )}
      </div>
    </PageContainer>
  );
}
