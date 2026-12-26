import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function StudentTimetablePage() {
  const user = await requirePageRole("STUDENT");

  const registrations = await prisma.registration.findMany({
    where: { student: { userId: user.id }, status: "REGISTERED" },
    select: {
      offering: {
        select: {
          section: true,
          course: { select: { code: true, title: true } },
          scheduleSlots: {
            orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
            select: { id: true, dayOfWeek: true, startTime: true, endTime: true, room: true, slotType: true },
          },
          examSessions: {
            orderBy: { examDate: "asc" },
            select: {
              id: true,
              examType: true,
              examDate: true,
              startTime: true,
              endTime: true,
              room: { select: { code: true, building: { select: { code: true } } } },
            },
          },
        },
      },
    },
  });

  const classRows = registrations.flatMap((r) =>
    r.offering.scheduleSlots.map((slot) => ({
      id: slot.id,
      course: `${r.offering.course.code} Sec ${r.offering.section}`,
      title: r.offering.course.title,
      day: slot.dayOfWeek,
      time: `${slot.startTime}–${slot.endTime}`,
      room: slot.room,
      type: slot.slotType,
    }))
  );

  const examRows = registrations.flatMap((r) =>
    r.offering.examSessions.map((ex) => ({
      id: ex.id,
      course: `${r.offering.course.code} Sec ${r.offering.section}`,
      type: ex.examType,
      date: ex.examDate.toISOString().slice(0, 10),
      time: `${ex.startTime}–${ex.endTime}`,
      room: ex.room ? `${ex.room.building.code}-${ex.room.code}` : "TBA",
    }))
  );

  return (
    <PageContainer
      title="My Timetable & Exams"
      description="Weekly class schedule and exams matching your current registered courses."
      actions={
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <a href="/api/timetable/export">Export iCal (.ics)</a>
          </Button>
          <Button asChild>
            <a href="/api/reports/exam-slip">Exam Slip PDF</a>
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Weekly Class Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {classRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No scheduled classes found for your registrations.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Day</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Room</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {classRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>{row.day}</TableCell>
                      <TableCell>{row.time}</TableCell>
                      <TableCell>
                        <span className="font-mono text-xs">{row.course}</span> — {row.title}
                      </TableCell>
                      <TableCell>{row.type}</TableCell>
                      <TableCell>{row.room}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scheduled Exams</CardTitle>
          </CardHeader>
          <CardContent>
            {examRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No exams scheduled yet for your registered courses.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Room</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {examRows.map((ex) => (
                    <TableRow key={ex.id}>
                      <TableCell>{ex.date}</TableCell>
                      <TableCell>{ex.time}</TableCell>
                      <TableCell className="font-mono text-xs">{ex.course}</TableCell>
                      <TableCell>{ex.type}</TableCell>
                      <TableCell>{ex.room}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
