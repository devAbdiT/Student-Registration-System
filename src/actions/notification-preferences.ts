"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthorizationError, requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { NOTIFICATION_EVENT_TYPES } from "@/lib/services/notifications-core";

const prefSchema = z.object({
  eventType: z.enum(NOTIFICATION_EVENT_TYPES),
  channel: z.enum(["IN_APP", "EMAIL", "SMS"]),
  enabled: z.boolean(),
});

export async function updateNotificationPreferenceAction(input: {
  eventType: (typeof NOTIFICATION_EVENT_TYPES)[number];
  channel: "IN_APP" | "EMAIL" | "SMS";
  enabled: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const user = await requireUser();
    const parsed = prefSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid preference." };
    }

    await prisma.notificationPreference.upsert({
      where: {
        userId_eventType_channel: {
          userId: user.id,
          eventType: parsed.data.eventType,
          channel: parsed.data.channel,
        },
      },
      update: { enabled: parsed.data.enabled },
      create: {
        userId: user.id,
        eventType: parsed.data.eventType,
        channel: parsed.data.channel,
        enabled: parsed.data.enabled,
      },
    });

    revalidatePath("/dashboard/notifications/preferences");
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to save preference." };
  }
}
