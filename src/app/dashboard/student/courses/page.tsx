import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

        {/* Empty state or Offerings grid */}
        {emptyReason ? (
          <Card className="bg-surface">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              {emptyReason}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {offerings.map((offering) => (
              <Card key={offering.id} className="flex flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">
                        {offering.course.code} — {offering.course.title}
                      </CardTitle>
                      <CardDescription>
                        Section {offering.section} · {offering.course.credits}{" "}
                        credits
                      </CardDescription>
                    </div>
                    <span
                      className={
                        offering.seatsLeft === 0
                          ? "shrink-0 rounded-full bg-destructive px-2.5 py-0.5 text-xs font-medium text-destructive-foreground"
                          : offering.seatsLeft <= 3
                            ? "shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground"
                            : "shrink-0 rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                      }
                    >
                      {offering.seatsLeft} seat
                      {offering.seatsLeft === 1 ? "" : "s"} left
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 space-y-2 text-sm">
                  <p>
                    <span className="font-medium text-foreground">
                      Prerequisites:
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {offering.course.prerequisites.length > 0
                        ? offering.course.prerequisites
                            .map((p) => p.code)
                            .join(", ")
                        : "None"}
                    </span>
                  </p>
                  <p>
                    <span className="font-medium text-foreground">
                      Instructor:
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {offering.instructors.length > 0
                        ? offering.instructors.map((i) => i.name).join(", ")
                        : "TBA"}
                    </span>
                  </p>
                  <p>
                    <span className="font-medium text-foreground">
                      Schedule:
                    </span>{" "}
                    <span className="text-muted-foreground">
                      {offering.scheduleSlots.length > 0
                        ? offering.scheduleSlots
                            .map(
                              (s) =>
                                `${s.dayOfWeek.slice(0, 3)} ${s.startTime}-${s.endTime} (${s.room})`
                            )
                            .join(" · ")
                        : "TBA"}
                    </span>
                  </p>
                </CardContent>
                <CardFooter>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/dashboard/student/courses/${offering.id}`}>
                      View Details
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
