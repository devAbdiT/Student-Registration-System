import type {
  AnnouncementPriority,
  UserRole,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

const PRIORITY_RANK: Record<AnnouncementPriority, number> = {
  HIGH: 0,
  IMPORTANT: 1,
  NORMAL: 2,
};

export interface ActiveAnnouncementView {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  publishedAt: Date | null;
  expiresAt: Date | null;
}

/**
 * Returns ONLY active announcements:
 * - status === "PUBLISHED"
 * - not expired (expiresAt is null OR expiresAt > now)
 * - matching role (public homepage passes role = null -> targetRole: null only)
 */
export async function getActiveAnnouncements(params?: {
  role?: UserRole | null;
  limit?: number;
  now?: Date;
}): Promise<ActiveAnnouncementView[]> {
  const now = params?.now ?? new Date();
  const limit = params?.limit ?? 5;

  const rows = await prisma.announcement.findMany({
    where: {
      status: "PUBLISHED",
      AND: [
        {
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        params?.role
          ? {
              OR: [{ targetRole: null }, { targetRole: params.role }],
            }
          : { targetRole: null },
      ],
    },
    orderBy: { publishedAt: "desc" },
    take: limit * 2,
    select: {
      id: true,
      title: true,
      body: true,
      priority: true,
      publishedAt: true,
      expiresAt: true,
    },
  });

  return rows
    .sort((a, b) => {
      const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (pDiff !== 0) return pDiff;
      return (
        (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)
      );
    })
    .slice(0, limit);
}

export async function getAllAnnouncementsForManager() {
  return prisma.announcement.findMany({
    orderBy: [{ updatedAt: "desc" }],
    select: {
      id: true,
      title: true,
      body: true,
      priority: true,
      targetRole: true,
      status: true,
      publishedAt: true,
      expiresAt: true,
      updatedAt: true,
      author: { select: { name: true } },
    },
  });
}
