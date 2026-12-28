import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getDatabaseUrl } from "@/lib/env";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  const rawMax = Number(process.env.PG_POOL_MAX ?? 10);
  const max = Number.isFinite(rawMax) && rawMax >= 1 ? Math.floor(rawMax) : 10;

  const adapter = new PrismaPg({
    connectionString: getDatabaseUrl(),
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });
}

/**
 * Shared Prisma client instance. Reused across hot reloads in development
 * to avoid exhausting PostgreSQL connection limits.
 */
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Runs a lightweight query to verify PostgreSQL connectivity.
 */
export async function checkDatabaseConnection(): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
