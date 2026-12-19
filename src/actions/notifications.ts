"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AuthorizationError, requireUser } from "@/lib/permissions";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/services/notifications";

const markReadSchema = z.object({
  notificationId: z.string().trim().min(1),
});

export async function markNotificationReadAction(input: {
  notificationId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const user = await requireUser();
    const parsed = markReadSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid notification ID." };
    }

    await markNotificationRead({
      userId: user.id,
      notificationId: parsed.data.notificationId,
    });
    revalidatePath("/dashboard/notifications");
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to update notification." };
  }
}

export async function markAllNotificationsReadAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  try {
    const user = await requireUser();
    await markAllNotificationsRead(user.id);
    revalidatePath("/dashboard/notifications");
    return { ok: true };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to update notifications." };
  }
}
