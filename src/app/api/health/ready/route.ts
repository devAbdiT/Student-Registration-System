import { NextResponse } from "next/server";
import { logEvent } from "@/lib/logger";
import { checkDatabaseConnection } from "@/lib/prisma";

/**
 * Readiness health check — confirms PostgreSQL is reachable.
 * Returns HTTP 503 if the database cannot answer `SELECT 1`.
 */
export async function GET() {
  try {
    await checkDatabaseConnection();
    return NextResponse.json(
      {
        status: "ready",
        database: "up",
        timestamp: new Date().toISOString(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    logEvent("error", "Readiness check failed: database unreachable", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      {
        status: "not_ready",
        database: "down",
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
