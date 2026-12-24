import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { PaginationControls } from "@/components/shared/pagination-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import {
  getReportTableData,
  isReportType,
  REPORT_LABELS,
  REPORT_TYPES,
  type ReportType,
} from "@/lib/services/reports";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    semesterId?: string;
    departmentId?: string;
    page?: string;
  }>;
}) {
  await requirePageRole(["REGISTRAR", "ADMIN"]);
  const params = await searchParams;
  const type: ReportType = isReportType(params.type)
    ? params.type
    : "registered-students";

  const [report, semesters, departments] = await Promise.all([
    getReportTableData({
      type,
      semesterId: params.semesterId,
      departmentId: params.departmentId,
      page: params.page,
    }),
    prisma.semester.findMany({
      orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
      select: { id: true, name: true },
    }),
    prisma.department.findMany({
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
  ]);

  const exportParams = new URLSearchParams({ type });
  if (params.semesterId) exportParams.set("semesterId", params.semesterId);
  if (params.departmentId) exportParams.set("departmentId", params.departmentId);

  return (
    <PageContainer
      title="Institutional Reports"
      description="Filter, paginate, and export institutional reports as PDF (Admin & Registrar only)."
      actions={
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <a href={`/api/reports/export-csv?${exportParams.toString()}`}>
              Export CSV
            </a>
          </Button>
          <Button asChild>
            <a href={`/api/reports/export?${exportParams.toString()}`}>
              Export PDF
            </a>
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <form
          method="GET"
          action="/dashboard/registrar/reports"
          className="grid gap-3 rounded-md border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <select
            name="type"
            defaultValue={type}
            aria-label="Report type"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {REPORT_LABELS[rt]}
              </option>
            ))}
          </select>
          <select
            name="semesterId"
            defaultValue={params.semesterId ?? ""}
            aria-label="Filter by semester"
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">All semesters</option>
            {semesters.map((s) => (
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
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="flex-1">
              Run Report
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/registrar/reports">Reset</Link>
            </Button>
          </div>
        </form>

        <Card>
          <CardContent className="pt-6">
            {report.rows.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No records match the selected filters.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader className="bg-surface">
                      <TableRow>
                        {report.headers.map((h) => (
                          <TableHead key={h}>{h}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {report.rows.map((row, idx) => (
                        <TableRow key={idx}>
                          {row.map((cell, ci) => (
                            <TableCell key={ci}>{cell}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  basePath="/dashboard/registrar/reports"
                  page={report.page}
                  totalPages={report.totalPages}
                  totalCount={report.totalCount}
                  query={{
                    type,
                    semesterId: params.semesterId,
                    departmentId: params.departmentId,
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
