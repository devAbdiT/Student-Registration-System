import { RoomsExamsManager } from "@/components/admin/rooms-exams-manager";
import { PageContainer } from "@/components/layout/page-container";
import { requirePageRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function RoomsExamsPage() {
  await requirePageRole(["ADMIN", "REGISTRAR"]);

  const [buildings, rooms, offerings] = await Promise.all([
    prisma.building.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    prisma.room.findMany({
      orderBy: [{ building: { code: "asc" } }, { code: "asc" }],
      select: { id: true, code: true, name: true, building: { select: { code: true } } },
    }),
    prisma.courseOffering.findMany({
      take: 100,
      orderBy: [{ course: { code: "asc" } }, { section: "asc" }],
      select: { id: true, section: true, course: { select: { code: true } }, semester: { select: { name: true } } },
    }),
  ]);

  return (
    <PageContainer
      title="Buildings, Rooms & Exams"
      description="Manage campus rooms and schedule exams with automatic room and student clash warnings."
    >
      <RoomsExamsManager
        buildings={buildings}
        rooms={rooms.map((r) => ({ id: r.id, code: r.code, name: r.name, buildingCode: r.building.code }))}
        offerings={offerings.map((o) => ({ id: o.id, label: `${o.course.code} Sec ${o.section} (${o.semester.name})` }))}
      />
    </PageContainer>
  );
}
