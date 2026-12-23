/**
 * Integration tests against a real PostgreSQL test database.
 * Run with:
 *   docker compose -f docker-compose.test.yml up -d
 *   TEST_DATABASE_URL="postgresql://postgres:postgres_test_password@localhost:5433/jit_srs_test" npm run test:db:reset
 *   TEST_DATABASE_URL="postgresql://postgres:postgres_test_password@localhost:5433/jit_srs_test" npm run test:integration
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { createTestAcademicFixture, createTestStudent } from "./factories";

const testDbUrl = process.env.TEST_DATABASE_URL?.trim();
const shouldRun = Boolean(testDbUrl);

const describeDb = shouldRun ? describe : describe.skip;

describeDb("PostgreSQL integration tests", () => {
  const adapter = new PrismaPg({ connectionString: testDbUrl! });
  const prisma = new PrismaClient({ adapter });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("gives exactly ONE student the last seat when 10 request simultaneously", async () => {
    const fixture = await createTestAcademicFixture(prisma);
    const students = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createTestStudent(prisma, fixture.department.id, idx + 1)
      )
    );

    const outcomes = await Promise.all(
      students.map((student) =>
        prisma.$transaction(async (tx) => {
          const lockedRows = await tx.$queryRaw<
            Array<{ capacity: number; enrolledCount: number }>
          >`
            SELECT capacity, "enrolledCount"
            FROM "CourseOffering"
            WHERE id = ${fixture.offering.id}
            FOR UPDATE
          `;
          const locked = lockedRows[0];
          const registeredCount = await tx.registration.count({
            where: { offeringId: fixture.offering.id, status: "REGISTERED" },
          });
          const currentCount = Math.max(locked.enrolledCount, registeredCount);

          if (currentCount < locked.capacity) {
            await tx.registration.create({
              data: {
                studentId: student.profile.id,
                offeringId: fixture.offering.id,
                semesterId: fixture.semester.id,
                status: "REGISTERED",
                registeredAt: new Date(),
              },
            });
            await tx.courseOffering.update({
              where: { id: fixture.offering.id },
              data: { enrolledCount: currentCount + 1 },
            });
            return "REGISTERED";
          }

          const maxEntry = await tx.waitlistEntry.aggregate({
            where: { offeringId: fixture.offering.id },
            _max: { position: true },
          });
          const position = (maxEntry._max.position ?? 0) + 1;

          await tx.waitlistEntry.create({
            data: {
              studentId: student.profile.id,
              offeringId: fixture.offering.id,
              position,
              status: "WAITING",
            },
          });
          await tx.registration.create({
            data: {
              studentId: student.profile.id,
              offeringId: fixture.offering.id,
              semesterId: fixture.semester.id,
              status: "WAITLISTED",
            },
          });
          return "WAITLISTED";
        })
      )
    );

    expect(outcomes.filter((o) => o === "REGISTERED")).toHaveLength(1);
    expect(outcomes.filter((o) => o === "WAITLISTED")).toHaveLength(9);

    const waitlist = await prisma.waitlistEntry.findMany({
      where: { offeringId: fixture.offering.id },
      orderBy: { position: "asc" },
      select: { position: true },
    });
    expect(waitlist.map((w) => w.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("enforces append-only ActivityLog triggers on UPDATE and DELETE", async () => {
    const log = await prisma.activityLog.create({
      data: {
        action: "INTEGRATION_TEST_LOG",
        entityType: "Test",
        entityId: "1",
      },
      select: { id: true },
    });

    await expect(
      prisma.activityLog.update({
        where: { id: log.id },
        data: { action: "TAMPERED" },
      })
    ).rejects.toThrow(/append-only/i);

    await expect(
      prisma.activityLog.delete({ where: { id: log.id } })
    ).rejects.toThrow(/append-only/i);
  });
});
