import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface DashboardStatsView {
  students: number;
  instructors: number;
  staff: number;
  activeCourses: number;
  registrations: number;
  pendingAddDrops: number;
  activeAnnouncements: number;
  pendingFeedback: number;
  gradeProgress: {
    totalSheets: number;
    publishedSheets: number;
    approvedSheets: number;
    submittedSheets: number;
    draftSheets: number;
  };
}

export function StatsOverviewCards({ stats }: { stats: DashboardStatsView }) {
  const cards = [
    { label: "Students", value: stats.students },
    { label: "Instructors", value: stats.instructors },
    { label: "Staff (Registrar/Admin)", value: stats.staff },
    { label: "Active Courses", value: stats.activeCourses },
    { label: "Registered Enrollments", value: stats.registrations },
    { label: "Pending Add/Drop", value: stats.pendingAddDrops },
    { label: "Active Announcements", value: stats.activeAnnouncements },
    { label: "Pending Feedback", value: stats.pendingFeedback },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="bg-surface">
            <CardContent className="py-4">
              <p className="text-xs font-medium text-muted-foreground">
                {c.label}
              </p>
              <p className="mt-1 text-2xl font-semibold text-primary">
                {c.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Grade Sheet Progress</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-6 text-sm">
          <div>
            <span className="text-muted-foreground">Total: </span>
            <span className="font-semibold">
              {stats.gradeProgress.totalSheets}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">Draft/Returned: </span>
            <span className="font-semibold">
              {stats.gradeProgress.draftSheets}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">Submitted: </span>
            <span className="font-semibold">
              {stats.gradeProgress.submittedSheets}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">Approved: </span>
            <span className="font-semibold">
              {stats.gradeProgress.approvedSheets}
            </span>
          </div>
          <div>
            <span className="text-muted-foreground">Published: </span>
            <span className="font-semibold text-success">
              {stats.gradeProgress.publishedSheets}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
