import { OfferingManager } from "@/components/admin/offering-manager";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getOfferingsForAdmin } from "@/lib/services/offerings";

export default async function AdminOfferingsPage() {
  await requirePageRole("ADMIN");

  const [offerings, courses, semesters, instructors] = await Promise.all([
    getOfferingsForAdmin(),
    prisma.course.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
      select: { id: true, code: true, title: true },
    }),
    prisma.semester.findMany({
      orderBy: [{ isActive: "desc" }, { startDate: "desc" }],
      select: { id: true, name: true, isActive: true },
    }),
    prisma.instructorProfile.findMany({
      orderBy: { user: { name: "asc" } },
      select: {
        id: true,
        user: { select: { name: true, email: true } },
        department: { select: { code: true } },
      },
    }),
  ]);

  return (
    <PageContainer
      title="Course Offerings & Schedules"
      description="Create offerings per semester and section, manage seat capacity, weekly schedule slots, and assigned instructors."
    >
      <OfferingManager
        offerings={offerings}
        courses={courses.map((c) => ({
          id: c.id,
          label: `${c.code} — ${c.title}`,
        }))}
        semesters={semesters.map((s) => ({
          id: s.id,
          label: `${s.name}${s.isActive ? " (Active)" : ""}`,
        }))}
        instructors={instructors.map((i) => ({
          id: i.id,
          label: `${i.user.name} (${i.department.code})`,
        }))}
      />
    </PageContainer>
  );
}
