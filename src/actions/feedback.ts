"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { logActivity } from "@/lib/activity-log";
import {
  AuthorizationError,
  requireRole,
  requireUser,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit, getClientIpFromHeaders } from "@/lib/rate-limit";
import { createNotification } from "@/lib/services/notifications";
import {
  replyFeedbackSchema,
  submitFeedbackSchema,
  updateFeedbackStatusSchema,
  type ReplyFeedbackInput,
  type SubmitFeedbackInput,
  type UpdateFeedbackStatusInput,
} from "@/lib/validations/feedback";

const FEEDBACK_LIMIT = 3;
const FEEDBACK_WINDOW_MS = 5 * 60_000;

export async function submitFeedbackAction(
  input: SubmitFeedbackInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const user = await requireUser();
    const reqHeaders = await headers();
    const ip = getClientIpFromHeaders(reqHeaders);

    const limit = await checkSharedRateLimit({
      key: `feedback:${user.id}:${ip}`,
      limit: FEEDBACK_LIMIT,
      windowMs: FEEDBACK_WINDOW_MS,
    });
    if (!limit.allowed) {
      return {
        ok: false,
        error: `Too many feedback submissions. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
      };
    }

    const parsed = submitFeedbackSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid feedback input.",
      };
    }

    const created = await prisma.feedback.create({
      data: {
        authorId: user.id,
        subject: parsed.data.subject,
        category: parsed.data.category,
        message: parsed.data.message,
        status: "SUBMITTED",
      },
      select: { id: true },
    });

    await logActivity({
      actorId: user.id,
      action: "FEEDBACK_SUBMITTED",
      entityType: "Feedback",
      entityId: created.id,
      metadata: { category: parsed.data.category },
    });

    revalidatePath("/dashboard/feedback");
    revalidatePath("/dashboard/registrar/feedback");
    return { ok: true, message: "Feedback submitted." };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to submit feedback." };
  }
}

export async function replyToFeedbackAction(
  input: ReplyFeedbackInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = replyFeedbackSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid response.",
      };
    }

    const feedback = await prisma.feedback.findUnique({
      where: { id: parsed.data.feedbackId },
      select: { id: true, authorId: true, subject: true, status: true },
    });
    if (!feedback) {
      return { ok: false, error: "Feedback submission not found." };
    }

    const nextStatus =
      feedback.status === "RESOLVED" ? "RESOLVED" : "RESPONDED";

    await prisma.$transaction([
      prisma.feedbackResponse.create({
        data: {
          feedbackId: feedback.id,
          responderId: actor.id,
          message: parsed.data.message,
        },
      }),
      prisma.feedback.update({
        where: { id: feedback.id },
        data: { status: nextStatus },
      }),
    ]);

    await createNotification({
      userId: feedback.authorId,
      title: "Response to Your Feedback",
      message: `Staff replied to "${feedback.subject}".`,
      link: "/dashboard/feedback",
    });

    await logActivity({
      actorId: actor.id,
      action: "FEEDBACK_RESPONDED",
      entityType: "Feedback",
      entityId: feedback.id,
    });

    revalidatePath("/dashboard/feedback");
    revalidatePath("/dashboard/registrar/feedback");
    revalidatePath("/dashboard/notifications");
    return { ok: true, message: "Response sent and submitter notified." };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to send response." };
  }
}

export async function updateFeedbackStatusAction(
  input: UpdateFeedbackStatusInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = updateFeedbackStatusSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid status update." };
    }

    const updated = await prisma.feedback.update({
      where: { id: parsed.data.feedbackId },
      data: { status: parsed.data.status },
      select: { id: true, authorId: true, subject: true, status: true },
    });

    await createNotification({
      userId: updated.authorId,
      title: "Feedback Status Updated",
      message: `Your feedback "${updated.subject}" is now ${updated.status}.`,
      link: "/dashboard/feedback",
    });

    await logActivity({
      actorId: actor.id,
      action: "FEEDBACK_STATUS_UPDATED",
      entityType: "Feedback",
      entityId: updated.id,
      metadata: { status: updated.status },
    });

    revalidatePath("/dashboard/feedback");
    revalidatePath("/dashboard/registrar/feedback");
    revalidatePath("/dashboard/notifications");
    return { ok: true, message: `Status updated to ${updated.status}.` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to update status." };
  }
}
