import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requirePageRole } from "@/lib/permissions";
import {
  getStudentRegistrationHistory,
  REGISTRATION_STATUSES,
} from "@/lib/services/registration-history";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import type { RegistrationStatus } from "@/generated/prisma/client";

function statusBadgeClass(status: RegistrationStatus): string {
  switch (status) {
    case "REGISTERED":
      return "bg-success text-success-foreground";
    case "PENDING":
    case "WAITLISTED":
      return "bg-accent text-accent-foreground";
    case "REJECTED":
      return "bg-destructive text-destructive-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export default async function StudentHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    semesterId?: string;
    status?: string;
    q?: string;
    page?: string;
  }>;
}) {
  const user = await requirePageRole("STUDENT");
  const params = await searchParams;

  // Strictly scoped to authenticated user.id — ignores any foreign studentId param
  const data = await getStudentRegistrationHistory({
    userId: user.id,
    semesterId: params.semesterId,
    status: params.status,
    q: params.q,
    page: params.page,
  });

  return (
    <PageContainer
      title="Registration History"
      description="Your own past and current course registrations across semesters."
    >
      <div className="space-y-6">
        <form
          method="GET"
          action="/dashboard/student/history"
          className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Course code or title…"
            aria-label="Search course"
          />
          <select
            name="semesterId"
            defaultValue={params.semesterId ?? ""}
            aria-label="Filter by semester"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All semesters</option>
            {data.semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            name="status"
            defaultValue={params.status ?? ""}
            aria-label="Filter by status"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All statuses</option>
            {REGISTRATION_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="flex-1">
              Filter
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/student/history">Reset</Link>
            </Button>
          </div>
        </form>

        <Card>
          <CardContent className="pt-6">
            {data.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No registration records match your current filters.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader className="bg-surface">
                      <TableRow>
                        <TableHead>Year</TableHead>
                        <TableHead>Semester</TableHead>
                        <TableHead>Code</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Date (EAT)</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.items.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="whitespace-nowrap">
                            {item.academicYear}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            {item.semesterName}
                          </TableCell>
                          <TableCell className="font-medium whitespace-nowrap">
                            {item.courseCode} ({item.section})
                          </TableCell>
                          <TableCell>{item.courseTitle}</TableCell>
                          <TableCell>{item.credits}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            {formatEthiopianDateTime(item.date)}
                          </TableCell>
                          <TableCell>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}
                            >
                              {item.status}
                            </span>
                            {item.rejectionReason && (
                              <p className="mt-1 text-xs text-destructive">
                                {item.rejectionReason}
                              </p>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  basePath="/dashboard/student/history"
                  page={data.page}
                  totalPages={data.totalPages}
                  totalCount={data.totalCount}
                  query={{
                    q: params.q,
                    semesterId: params.semesterId,
                    status: params.status,
                  }}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
