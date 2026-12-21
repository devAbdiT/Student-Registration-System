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
import { formatEthiopianDateTime } from "@/lib/services/registration-window";
import { getActivityLogViewer } from "@/lib/services/reports";

export default async function AdminActivityLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await requirePageRole("ADMIN");
  const params = await searchParams;
  const data = await getActivityLogViewer({ q: params.q, page: params.page });

  return (
    <PageContainer
      title="Activity Logs (Read-Only)"
      description="Immutable audit trail of sensitive actions. Passwords, tokens, and secrets are never recorded."
    >
      <div className="space-y-6">
        <form
          method="GET"
          action="/dashboard/admin/logs"
          className="flex flex-wrap gap-2 rounded-md border border-border bg-surface p-4"
        >
          <Input
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Search action, entity type, or actor email…"
            aria-label="Search activity logs"
            className="max-w-md"
          />
          <Button type="submit" size="sm">
            Search
          </Button>
          {params.q && (
            <Button asChild variant="outline" size="sm">
              <Link href="/dashboard/admin/logs">Reset</Link>
            </Button>
          )}
        </form>

        <Card>
          <CardContent className="pt-6">
            {data.items.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No activity logs matched your search.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader className="bg-surface">
                      <TableRow>
                        <TableHead>Time (EAT)</TableHead>
                        <TableHead>Action</TableHead>
                        <TableHead>Entity</TableHead>
                        <TableHead>Actor</TableHead>
                        <TableHead>Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.items.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="whitespace-nowrap text-xs">
                            {formatEthiopianDateTime(log.createdAt)}
                          </TableCell>
                          <TableCell className="font-medium text-xs">
                            {log.action}
                          </TableCell>
                          <TableCell className="text-xs">
                            {log.entityType}
                            {log.entityId ? ` (${log.entityId})` : ""}
                          </TableCell>
                          <TableCell className="text-xs">
                            {log.actor?.email ?? "System"}
                          </TableCell>
                          <TableCell className="max-w-xs truncate font-mono text-[11px] text-muted-foreground">
                            {log.metadata ? JSON.stringify(log.metadata) : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <PaginationControls
                  basePath="/dashboard/admin/logs"
                  page={data.page}
                  totalPages={data.totalPages}
                  totalCount={data.totalCount}
                  query={{ q: params.q }}
                />
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
