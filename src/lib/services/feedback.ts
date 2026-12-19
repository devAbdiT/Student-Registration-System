import type { FeedbackStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { FEEDBACK_STATUSES } from "@/lib/validations/feedback";

function normalizeStatus(raw?: string): FeedbackStatus | undefined {
  if (!raw) return undefined;
  return FEEDBACK_STATUSES.includes(raw as FeedbackStatus)
    ? (raw as FeedbackStatus)
    : undefined;
}

/**
 * Loads ONLY the authenticated user's own feedback submissions and all replies.
 */
export async function getUserFeedbackSubmissions(userId: string) {
  return prisma.feedback.findMany({
    where: { authorId: userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      subject: true,
      category: true,
      message: true,
      status: true,
      createdAt: true,
      responses: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          message: true,
          createdAt: true,
          responder: { select: { name: true, role: true } },
        },
      },
    },
  });
}

/**
 * Loads all feedback submissions for Registrar / Admin review with search and filters.
 */
export async function getRegistrarFeedbackList(params: {
  q?: string;
  category?: string;
  status?: string;
}) {
  const q = params.q?.trim() ?? "";
  const status = normalizeStatus(params.status);
  const category = params.category?.trim() || undefined;

  const where: Prisma.FeedbackWhereInput = {
    ...(status ? { status } : {}),
    ...(category ? { category } : {}),
    ...(q
      ? {
          OR: [
            { subject: { contains: q, mode: "insensitive" } },
            { message: { contains: q, mode: "insensitive" } },
            {
              author: {
                OR: [
                  { name: { contains: q, mode: "insensitive" } },
                  { email: { contains: q, mode: "insensitive" } },
                ],
              },
            },
          ],
        }
      : {}),
  };

  return prisma.feedback.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      subject: true,
      category: true,
      message: true,
      status: true,
      createdAt: true,
      author: { select: { id: true, name: true, email: true, role: true } },
      responses: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          message: true,
          createdAt: true,
          responder: { select: { name: true, role: true } },
        },
      },
    },
  });
}
