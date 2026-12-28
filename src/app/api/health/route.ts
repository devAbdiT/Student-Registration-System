import { NextResponse } from "next/server";

/**
 * Liveness health check — confirms the Next.js server process is up.
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "jit-srs",
      timestamp: new Date().toISOString(),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
