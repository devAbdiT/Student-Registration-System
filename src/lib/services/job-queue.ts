import { Prisma } from "@/generated/prisma/client";
import { sendTransactionalEmail } from "@/lib/email";
import { getSmsProvider } from "@/lib/notifications/sms-provider";
import { prisma } from "@/lib/prisma";
import {
  buildNotificationIdempotencyKey,
  computeJobBackoffSeconds,
  renderNotificationTemplate,
  shouldRetryJob,
  type NotificationChannelValue,
  type NotificationEventTypeValue,
} from "@/lib/services/notifications-core";

export interface NotificationJobPayload {
  userId: string;
  recipientEmail: string;
  recipientName: string;
  recipientPhone?: string | null;
  eventType: NotificationEventTypeValue;
  channel: NotificationChannelValue;
  entityId: string;
  detail: string;
  link?: string;
}

/**
 * Enqueues a notification job idempotently (safe to call twice or inside a
 * database transaction — duplicate idempotencyKeys are silently ignored).
 */
export async function enqueueNotificationJob(
  payload: NotificationJobPayload
): Promise<{ queued: boolean; idempotencyKey: string }> {
  const idempotencyKey = buildNotificationIdempotencyKey({
    eventType: payload.eventType,
    userId: payload.userId,
    entityId: payload.entityId,
    channel: payload.channel,
  });

  try {
    await prisma.backgroundJob.create({
      data: {
        type: "SEND_NOTIFICATION",
        payload: payload as unknown as Prisma.InputJsonValue,
        idempotencyKey,
        status: "PENDING",
      },
    });
    return { queued: true, idempotencyKey };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      // Duplicate idempotencyKey — already queued or sent.
      return { queued: false, idempotencyKey };
    }
    throw error;
  }
}

/**
 * Processes due PENDING jobs using PostgreSQL `FOR UPDATE SKIP LOCKED` so
 * multiple workers never grab the same job at once.
 */
export async function processPendingJobs(batchSize = 20): Promise<{
  processed: number;
  succeeded: number;
  retried: number;
  failed: number;
}> {
  const now = new Date();
  const claimed = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM "BackgroundJob"
      WHERE status = 'PENDING' AND "nextRunAt" <= ${now}
      ORDER BY "nextRunAt" ASC
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    `;
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    await tx.backgroundJob.updateMany({
      where: { id: { in: ids } },
      data: { status: "RUNNING", lockedAt: now, attempts: { increment: 1 } },
    });
    return tx.backgroundJob.findMany({ where: { id: { in: ids } } });
  });

  let succeeded = 0;
  let retried = 0;
  let failed = 0;

  for (const job of claimed) {
    const payload = job.payload as unknown as NotificationJobPayload;
    try {
      if (job.type === "SEND_NOTIFICATION") {
        const rendered = renderNotificationTemplate(payload.eventType, {
          recipientName: payload.recipientName,
          detail: payload.detail,
          link: payload.link,
        });

        if (payload.channel === "IN_APP") {
          await prisma.notification.create({
            data: {
              userId: payload.userId,
              title: rendered.title,
              message: rendered.message,
              link: payload.link ?? null,
            },
          });
        } else if (payload.channel === "EMAIL") {
          await sendTransactionalEmail({
            to: payload.recipientEmail,
            subject: rendered.emailSubject,
            text: rendered.emailText,
            link: payload.link,
          });
        } else if (payload.channel === "SMS" && payload.recipientPhone) {
          await getSmsProvider().send({
            to: payload.recipientPhone,
            text: rendered.smsText,
          });
        }

        await prisma.notificationDeliveryLog.create({
          data: {
            jobId: job.id,
            userId: payload.userId,
            channel: payload.channel,
            eventType: payload.eventType,
            status: "SENT",
          },
        });
      }

      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: { status: "COMPLETED", completedAt: new Date(), lastError: null },
      });
      succeeded++;
    } catch (error) {
      const message =
        error instanceof Error ? error.message.slice(0, 500) : "Unknown error";

      await prisma.notificationDeliveryLog.create({
        data: {
          jobId: job.id,
          userId: payload.userId,
          channel: payload.channel,
          eventType: payload.eventType,
          status: "FAILED",
          errorMessage: message,
        },
      });

      if (shouldRetryJob({ attempts: job.attempts, maxAttempts: job.maxAttempts })) {
        const delaySec = computeJobBackoffSeconds(job.attempts);
        await prisma.backgroundJob.update({
          where: { id: job.id },
          data: {
            status: "PENDING",
            nextRunAt: new Date(Date.now() + delaySec * 1000),
            lastError: message,
            lockedAt: null,
          },
        });
        retried++;
      } else {
        await prisma.backgroundJob.update({
          where: { id: job.id },
          data: { status: "FAILED", lastError: message },
        });
        failed++;
      }
    }
  }

  return { processed: claimed.length, succeeded, retried, failed };
}
