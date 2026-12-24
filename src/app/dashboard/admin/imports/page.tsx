import { BulkImportManager } from "@/components/admin/bulk-import-manager";
import { PageContainer } from "@/components/layout/page-container";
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

export default async function BulkImportsPage() {
  await requirePageRole(["ADMIN", "REGISTRAR"]);

  const jobs = await prisma.importJob.findMany({
    take: 25,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      entityType: true,
      fileName: true,
      status: true,
      totalRows: true,
      validRows: true,
      importedRows: true,
      skippedRows: true,
      errorRows: true,
      createdAt: true,
    },
  });

  return (
    <PageContainer
      title="Bulk Import & Provisioning"
      description="Import students, instructors, courses, and offerings safely with row-level validation and audit history."
    >
      <div className="space-y-6">
        <BulkImportManager />

        <Card>
          <CardHeader>
            <CardTitle>Recent Import Jobs</CardTitle>
          </CardHeader>
          <CardContent>
            {jobs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No import jobs recorded yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Imported</TableHead>
                    <TableHead>Errors</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>{job.entityType}</TableCell>
                      <TableCell className="text-xs">{job.fileName}</TableCell>
                      <TableCell>{job.status}</TableCell>
                      <TableCell>{job.totalRows}</TableCell>
                      <TableCell>{job.importedRows}</TableCell>
                      <TableCell>{job.errorRows}</TableCell>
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
