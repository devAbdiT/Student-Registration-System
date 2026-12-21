import { RecordsManager } from "@/components/admin/records-manager";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function AdminRecordsPage() {
  await requirePageRole("ADMIN");

  const [departments, students, instructors] = await Promise.all([
    prisma.department.findMany({
      orderBy: { name: "asc" },
      select: { id: true, code: true, name: true },
    }),
    prisma.studentProfile.findMany({
      orderBy: { user: { name: "asc" } },
      select: {
        id: true,
        departmentId: true,
        admissionYear: true,
        yearLevel: true,
        programType: true,
        user: { select: { name: true, email: true, institutionalId: true } },
      },
    }),
    prisma.instructorProfile.findMany({
      orderBy: { user: { name: "asc" } },
      select: {
        id: true,
        departmentId: true,
        academicRank: true,
        officeLocation: true,
        user: { select: { name: true, email: true, institutionalId: true } },
      },
    }),
  ]);

  return (
    <PageContainer
      title="Student & Instructor Records"
      description="Administrator management for student and instructor academic profiles. All updates are audit-logged."
    >
      <RecordsManager
        departments={departments.map((d) => ({
          id: d.id,
          label: `${d.code} — ${d.name}`,
        }))}
        students={students.map((s) => ({
          id: s.id,
          name: s.user.name,
          email: s.user.email,
          institutionalId: s.user.institutionalId ?? "—",
          departmentId: s.departmentId,
          admissionYear: s.admissionYear,
          yearLevel: s.yearLevel,
          programType: s.programType,
        }))}
        instructors={instructors.map((i) => ({
          id: i.id,
          name: i.user.name,
          email: i.user.email,
          institutionalId: i.user.institutionalId ?? "—",
          departmentId: i.departmentId,
          academicRank: i.academicRank ?? "",
          officeLocation: i.officeLocation ?? "",
        }))}
      />
    </PageContainer>
  );
}
