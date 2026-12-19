import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePageRole } from "@/lib/permissions";
import { getAvailableOfferingDetail } from "@/lib/services/available-courses";

export default async function StudentOfferingDetailPage({
  params,
}: {
  params: Promise<{ offeringId: string }>;
}) {
  const user = await requirePageRole("STUDENT");
  const { offeringId } = await params;
  const { offering, windowStatus } = await getAvailableOfferingDetail(
    user.id,
    offeringId
  );

  if (!offering) {
    notFound();
  }

  return (
    <PageContainer
      title={`${offering.course.code} — ${offering.course.title}`}
      description={`Section ${offering.section} · ${offering.course.department.name} · ${
        windowStatus.semester?.name ?? ""
      }`}
      actions={
        <Button asChild variant="outline">
          <Link href="/dashboard/student/courses">Back to Courses</Link>
        </Button>
      }
    >
      <div className="space-y-6">
        {!windowStatus.registration.isOpen && (
          <div
            role="status"
            className="rounded-md border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <p className="font-semibold">Registration is currently closed</p>
            <p className="mt-1">{windowStatus.registration.reason}</p>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Course Overview</CardTitle>
            <CardDescription>
              {offering.course.description ?? "No description provided."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-muted-foreground">Credits</p>
              <p className="font-medium">{offering.course.credits}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Lecture / Lab Hours</p>
              <p className="font-medium">
                {offering.course.lectureHours} lec / {offering.course.labHours}{" "}
                lab
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Seats Left</p>
              <p className="font-medium">
                {offering.seatsLeft} / {offering.capacity}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Instructor(s)</p>
              <p className="font-medium">
                {offering.instructors.length > 0
                  ? offering.instructors.map((i) => i.name).join(", ")
                  : "TBA"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Prerequisites</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {offering.course.prerequisites.length === 0 ? (
              <p className="text-muted-foreground">No prerequisites required.</p>
            ) : (
              <ul className="list-disc space-y-1 pl-5">
                {offering.course.prerequisites.map((p) => (
                  <li key={p.code}>
                    <span className="font-medium">{p.code}</span> — {p.title}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Weekly Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {offering.scheduleSlots.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Schedule has not been published yet.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-md border border-border">
                <Table>
                  <TableHeader className="bg-surface">
                    <TableRow>
                      <TableHead>Day</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Room</TableHead>
                      <TableHead>Type</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {offering.scheduleSlots.map((slot) => (
                      <TableRow key={slot.id}>
                        <TableCell className="font-medium">
                          {slot.dayOfWeek}
                        </TableCell>
                        <TableCell>
                          {slot.startTime}–{slot.endTime}
                        </TableCell>
                        <TableCell>{slot.room}</TableCell>
                        <TableCell>{slot.slotType}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
