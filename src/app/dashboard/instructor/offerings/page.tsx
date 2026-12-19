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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePageRole } from "@/lib/permissions";
import { getOfferingsForInstructor } from "@/lib/services/offerings";

export default async function InstructorOfferingsPage() {
  const user = await requirePageRole("INSTRUCTOR");
  const offerings = await getOfferingsForInstructor(user.id);

  return (
    <PageContainer
      title="My Assigned Offerings"
      description="Course offerings and weekly schedules assigned to your account."
    >
      {offerings.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            You do not have any assigned course offerings yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {offerings.map((offering) => {
            const registeredCount = Math.max(
              offering._count.registrations,
              offering.enrolledCount
            );
            return (
              <Card key={offering.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-lg">
                        {offering.course.code} — {offering.course.title} (Section{" "}
                        {offering.section})
                      </CardTitle>
                      <CardDescription>
                        {offering.semester.name}
                        {offering.semester.isActive ? " · Active" : ""} ·{" "}
                        {offering.course.credits} credits · {registeredCount} /{" "}
                        {offering.capacity} registered
                      </CardDescription>
                    </div>
                    <span
                      className={
                        offering.isOpen
                          ? "inline-flex rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-success-foreground"
                          : "inline-flex rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                      }
                    >
                      {offering.isOpen ? "Open" : "Closed"}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  {offering.scheduleSlots.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No schedule slots published yet.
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
                <CardFooter>
                  <Button asChild size="sm">
                    <Link
                      href={`/dashboard/instructor/offerings/${offering.id}/grades`}
                    >
                      Roster &amp; Draft Grades
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
