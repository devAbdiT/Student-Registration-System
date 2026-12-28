import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCacheControlForScope } from "@/lib/services/scale-core";

/**
 * Public, NON-PERSONAL course catalog endpoint.
 * Safe to cache at CDN / reverse-proxy level because it never returns
 * user-specific grades, holds, or registration records.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const page = Math.max(1, Math.floor(Number(sp.get("page") ?? 1)) || 1);
  const pageSize = Math.min(50, Math.max(1, Math.floor(Number(sp.get("pageSize") ?? 20)) || 20));
  const departmentCode = sp.get("department")?.trim().toUpperCase() || undefined;

  const where = {
    isActive: true,
    deletedAt: null,
    ...(departmentCode ? { department: { code: departmentCode } } : {}),
  };

  const [total, items] = await Promise.all([
    prisma.course.count({ where }),
    prisma.course.findMany({
      where,
      orderBy: { code: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        code: true,
        title: true,
        credits: true,
        department: { select: { code: true, name: true } },
      },
    }),
  ]);

  return NextResponse.json(
    { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), items },
    {
      status: 200,
      headers: {
        "Cache-Control": getCacheControlForScope("PUBLIC"),
      },
    }
  );
}
