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
  getRegistrarRegistrations,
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

export default async function RegistrarRegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    semesterId?: string;
    departmentId?: string;
    courseId?: string;
    status?: string;
    page?: string;
  }>;
}) {
  await requirePageRole(["REGISTRAR", "ADMIN"]);
  const params = await searchParams;

  const data = await getRegistrarRegistrations({
    q: params.q,
    semesterId: params.semesterId,
    departmentId: params.departmentId,
    courseId: params.courseId,
    status: params.status,
    page: params.page,
  });

  return (
    <PageContainer
      title="Registration Review"
      description="Search and filter student registrations by semester, department, course, and status."
    >
      <div className="space-y-6">
        <form
          method="GET"
          action="/dashboard/registrar/registrations"
          className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Student name, email, ID, or course…"
            aria-label="Search registrations"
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
            name="departmentId"
            defaultValue={params.departmentId ?? ""}
            aria-label="Filter by department"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All departments</option>
            {data.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
          <select
            name="courseId"
            defaultValue={params.courseId ?? ""}
            aria-label="Filter by course"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All courses</option>
            {data.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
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
              Apply Filters
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/registrar/registrations">Reset</Link>
            </Button>
          </div>
        </form>

        <Card>
          <CardContent className="pt-6">
            {data.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No registrations match the selected filters.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader className="bg-surface">
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Dept</TableHead>
                        <TableHead>Semester</TableHead>
                        <TableHead>Course</TableHead>
                        <TableHead>Date (EAT)</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.items.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <p className="font-medium">{item.studentName}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.studentId} · {item.studentEmail}
                            </p>
                          </TableCell>
                          <TableCell>{item.departmentCode}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            <p>{item.semesterName}</p>
                            <p className="text-muted-foreground">
                              {item.academicYear}
                            </p>
                          </TableCell>
                          <TableCell>
                            <p className="font-medium whitespace-nowrap">
                              {item.courseCode} ({item.section})
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.courseTitle} · {item.credits} cr
                            </p>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            {formatEthiopianDateTime(item.date)}
                          </TableCell>
                          <TableCell>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}
                            >
                              {item.status}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  basePath="/dashboard/registrar/registrations"
                  page={data.page}
                  totalPages={data.totalPages}
                  totalCount={data.totalCount}
                  query={{
                    q: params.q,
                    semesterId: params.semesterId,
                    departmentId: params.departmentId,
                    courseId: params.courseId,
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
