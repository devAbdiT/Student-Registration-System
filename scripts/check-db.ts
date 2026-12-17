import "dotenv/config";
import { checkDatabaseConnection, prisma } from "../src/lib/prisma";

async function main() {
  try {
    await checkDatabaseConnection();
    console.log("Database connection succeeded (SELECT 1).");
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error";
    console.error(`Database connection failed: ${message}`);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

void main();
