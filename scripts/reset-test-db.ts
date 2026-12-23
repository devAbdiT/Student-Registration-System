/**
 * Safely resets the isolated TEST database by running `prisma migrate reset --force`.
 * Refuses to run unless TEST_DATABASE_URL / DATABASE_URL clearly points to a test DB.
 */
import { execSync } from "node:child_process";

const targetUrl =
  process.env.TEST_DATABASE_URL?.trim() || process.env.DATABASE_URL?.trim() || "";

if (!targetUrl) {
  console.error("ERROR: Set TEST_DATABASE_URL (e.g. postgresql://postgres:postgres_test_password@localhost:5433/jit_srs_test).");
  process.exit(1);
}

const isSafeTestTarget =
  targetUrl.includes("jit_srs_test") || targetUrl.includes("localhost:5433");

if (!isSafeTestTarget) {
  console.error(
    "REFUSING TO RESET: DATABASE_URL does not look like an isolated test database (expected jit_srs_test or localhost:5433)."
  );
  process.exit(1);
}

console.log("Resetting test database...");
execSync("npx prisma migrate reset --force --skip-seed", {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: targetUrl },
});
console.log("Test database reset complete.");
