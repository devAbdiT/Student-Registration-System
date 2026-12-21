import { PageContainer } from "@/components/layout/page-container";
import { HoldsManager } from "@/components/registrar/holds-manager";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { formatEthiopianDateTime } from "@/lib/services/registration-window";

export default async function AcademicHoldsPage() {
  await requirePageRole(["REGISTRAR", "ADMIN"]);

  const [students, holds] = await Promise.all([
    prisma.studentProfile.findMany({
      orderBy: { user: { name: "asc" } },
      select: {
        id: true,
        user: { select: { name: true, institutionalId: true } },
      },
    }),
    prisma.academicHold.findMany({
      orderBy: [{ isActive: "desc" }, { placedAt: "desc" }],
      select: {
        id: true,
        type: true,
        reason: true,
        isBlocking: true,
        isActive: true,
        placedAt: true,
        liftedAt: true,
        student: {
          select: { user: { select: { name: true, institutionalId: true } } },
        },
        placedBy: { select: { name: true } },
        liftedBy: { select: { name: true } },
      },
    }),
  ]);

  return (
    <PageContainer
      title="Academic Holds"
      description="Place and release blocking or advisory holds on student accounts. Releasing a blocking hold immediately allows registration."
    >
      <HoldsManager
        students={students.map((s) => ({
          id: s.id,
          label: `${s.user.name} (${s.user.institutionalId ?? "—"})`,
        }))}
        holds={holds.map((h) => ({
          id: h.id,
          studentLabel: `${h.student.user.name} (${h.student.user.institutionalId ?? "—"})`,
          type: h.type,
          reason: h.reason,
          isBlocking: h.isBlocking,
          isActive: h.isActive,
          placedByName: h.placedBy.name,
          placedAtLabel: formatEthiopianDateTime(h.placedAt),
          liftedByName: h.liftedBy?.name ?? null,
          liftedAtLabel: h.liftedAt ? formatEthiopianDateTime(h.liftedAt) : null,
        }))}
      />
    </PageContainer>
  );
}
