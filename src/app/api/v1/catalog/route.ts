import { NextResponse, type NextRequest } from "next/server";
import { verifyApiKey } from "@/lib/integrations/api-keys";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";

/**
 * External Public API v1 — read-only active course catalog.
 * Protected by:
 *   1. `X-API-Key` header verified against SHA-256 `PUBLIC_API_KEY_HASH` env var
 *   2. Shared PostgreSQL rate limit (60 requests / minute per IP)
 */
export async function GET(request: NextRequest) {
  const apiKey = request.headers.get("x-api-key");
  const expectedHash = process.env.PUBLIC_API_KEY_HASH;

  if (!verifyApiKey(apiKey, expectedHash)) {
    return NextResponse.json(
      { error: "Invalid or missing API key." },
      { status: 401 }
    );
  }

  const ip = getClientIpFromHeaders(request.headers);
  const limit = await checkSharedRateLimit({
    key: `public-api-v1:${ip}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const page = Math.max(1, Math.floor(Number(request.nextUrl.searchParams.get("page") ?? 1)) || 1);
  const pageSize = Math.min(100, Math.max(1, Math.floor(Number(request.nextUrl.searchParams.get("pageSize") ?? 25)) || 25));

  const [total, courses] = await Promise.all([
    prisma.course.count({ where: { isActive: true, deletedAt: null } }),
    prisma.course.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { code: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        code: true,
        title: true,
        credits: true,
        department: { select: { code: true, name: true } },
      },
    }),
  ]);

  return NextResponse.json(
    { page, pageSize, total, courses },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
