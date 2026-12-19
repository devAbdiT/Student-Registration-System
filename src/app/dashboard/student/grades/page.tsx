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
import { getStudentPublishedGrades } from "@/lib/services/student-grades";

export default async function StudentGradesPage() {
  const user = await requirePageRole("STUDENT");
  const { student, report } = await getStudentPublishedGrades(user.id);

  return (
    <PageContainer
      title="My Published Grades"
      description={
        student
          ? `${student.name} (${student.institutionalId}) · ${student.departmentName}`
          : "Only published grades appear on this page."
      }
      actions={
        student ? (
          <Button asChild>
            <a href="/api/reports/grades">Download PDF Report</a>
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <Card className="border-primary/20 bg-surface">
          <CardContent className="grid gap-4 py-6 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Cumulative GPA (CGPA)
              </p>
              <p className="text-2xl font-semibold text-primary">
                {report.cumulativeGpa.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Cumulative Credits
              </p>
              <p className="text-2xl font-semibold text-foreground">
                {report.cumulativeCredits}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Repeated Courses Policy
              </p>
              <p className="text-xs text-muted-foreground">
                {report.repeatedCourseCodes.length > 0
                  ? `Latest attempt counted in CGPA for: ${report.repeatedCourseCodes.join(", ")}.`
                  : "Latest published attempt counts in CGPA for repeated courses."}
              </p>
            </div>
          </CardContent>
        </Card>

        {report.semesters.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              You have no published grades yet. Draft or unpublished grades stay
              hidden until officially published.
            </CardContent>
          </Card>
        ) : (
          report.semesters.map((sem) => (
            <Card key={sem.semesterId}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{sem.semesterName}</CardTitle>
                    <CardDescription>{sem.academicYearLabel}</CardDescription>
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold text-primary">
                      Semester GPA: {sem.gpa.toFixed(2)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {sem.credits} credit{sem.credits === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader className="bg-surface">
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Course Title</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Grade</TableHead>
                        <TableHead>Points</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sem.courses.map((course) => (
                        <TableRow key={`${sem.semesterId}-${course.courseId}`}>
                          <TableCell className="font-medium">
                            {course.courseCode}
                          </TableCell>
                          <TableCell>{course.courseTitle}</TableCell>
                          <TableCell>{course.credits}</TableCell>
                          <TableCell className="font-semibold">
                            {course.letterGrade}
                          </TableCell>
                          <TableCell>{course.gradePoints.toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </PageContainer>
  );
}
