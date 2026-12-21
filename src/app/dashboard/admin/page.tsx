import { UserManagementTable } from "@/components/admin/user-management-table";
import { PageContainer } from "@/components/layout/page-container";
import { DashboardAnnouncements } from "@/components/shared/dashboard-announcements";
import { StatsOverviewCards } from "@/components/shared/stats-overview-cards";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getDashboardStatistics } from "@/lib/services/reports";

export default async function AdminDashboardPage() {
  const admin = await requirePageRole("ADMIN");

  const [stats, users, recentLogs] = await Promise.all([
    getDashboardStatistics(),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        institutionalId: true,
        role: true,
        status: true,
      },
    }),
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        createdAt: true,
        actor: { select: { email: true } },
      },
    }),
  ]);

  return (
    <PageContainer
      title={`Welcome, ${admin.name}`}
      description="Administrator dashboard — manage accounts, activation status, roles, and activity logs."
    >
      <div className="space-y-6">
        <DashboardAnnouncements role="ADMIN" />
        <StatsOverviewCards stats={stats} />
        <Card>
          <CardHeader>
            <CardTitle>User Accounts &amp; Activation</CardTitle>
            <CardDescription>
              Approve pending staff accounts, deactivate users, or update roles.
              Every change is logged.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UserManagementTable users={users} currentAdminId={admin.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity Logs</CardTitle>
            <CardDescription>
              Immutable audit trail of recent sensitive actions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No activity logs recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <span className="font-medium text-foreground">
                        {log.action}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        on {log.entityType}
                        {log.entityId ? ` (${log.entityId})` : ""}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {log.actor?.email ?? "System"} ·{" "}
                      {log.createdAt.toISOString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
