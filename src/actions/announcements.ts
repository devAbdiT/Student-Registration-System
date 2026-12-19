"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  announcementInputSchema,
  type AnnouncementInput,
} from "@/lib/validations/announcements";
import { parseAddisAbabaDate } from "@/lib/validations/calendar";

const idSchema = z.object({ id: z.string().trim().min(1) });

function revalidateAnnouncements() {
  revalidatePath("/");
  revalidatePath("/dashboard/registrar/announcements");
  revalidatePath("/dashboard/student");
  revalidatePath("/dashboard/instructor");
  revalidatePath("/dashboard/registrar");
  revalidatePath("/dashboard/admin");
}

export async function saveAnnouncementDraftAction(
  input: AnnouncementInput
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = announcementInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid announcement data.",
      };
    }

    const expiresAt = parsed.data.expiresAt
      ? parseAddisAbabaDate(parsed.data.expiresAt)
      : null;
    const targetRole =
      parsed.data.targetRole === "ALL" ? null : parsed.data.targetRole;

    if (parsed.data.id) {
      const existing = await prisma.announcement.findUnique({
        where: { id: parsed.data.id },
        select: { id: true, status: true },
      });
      if (!existing) {
        return { ok: false, error: "Announcement not found." };
      }

      await prisma.announcement.update({
        where: { id: existing.id },
        data: {
          title: parsed.data.title,
          body: parsed.data.body,
          priority: parsed.data.priority,
          targetRole,
          expiresAt,
        },
      });

      await logActivity({
        actorId: actor.id,
        action: "ANNOUNCEMENT_UPDATED",
        entityType: "Announcement",
        entityId: existing.id,
        metadata: { title: parsed.data.title, priority: parsed.data.priority },
      });

      revalidateAnnouncements();
      return { ok: true, message: "Announcement updated." };
    }

    const created = await prisma.announcement.create({
      data: {
        authorId: actor.id,
        title: parsed.data.title,
        body: parsed.data.body,
        priority: parsed.data.priority,
        targetRole,
        expiresAt,
        status: "DRAFT",
      },
      select: { id: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "ANNOUNCEMENT_DRAFT_CREATED",
      entityType: "Announcement",
      entityId: created.id,
      metadata: { title: parsed.data.title, priority: parsed.data.priority },
    });

    revalidateAnnouncements();
    return { ok: true, message: "Draft announcement saved." };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to save announcement." };
  }
}

export async function publishAnnouncementAction(input: {
  id: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = idSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid announcement ID." };
    }

    const existing = await prisma.announcement.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, status: true, expiresAt: true, title: true },
    });
    if (!existing) {
      return { ok: false, error: "Announcement not found." };
    }

    if (existing.expiresAt && existing.expiresAt.getTime() <= Date.now()) {
      return {
        ok: false,
        error: "Cannot publish an announcement with a past expiry date.",
      };
    }

    await prisma.announcement.update({
      where: { id: existing.id },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
      },
    });

    await logActivity({
      actorId: actor.id,
      action: "ANNOUNCEMENT_PUBLISHED",
      entityType: "Announcement",
      entityId: existing.id,
      metadata: { title: existing.title },
    });

    revalidateAnnouncements();
    return { ok: true, message: `Published "${existing.title}".` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to publish announcement." };
  }
}

export async function archiveAnnouncementAction(input: {
  id: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = idSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid announcement ID." };
    }

    const updated = await prisma.announcement.update({
      where: { id: parsed.data.id },
      data: { status: "ARCHIVED" },
      select: { id: true, title: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "ANNOUNCEMENT_ARCHIVED",
      entityType: "Announcement",
      entityId: updated.id,
      metadata: { title: updated.title },
    });

    revalidateAnnouncements();
    return { ok: true, message: `Archived "${updated.title}".` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to archive announcement." };
  }
}

export async function deleteDraftAnnouncementAction(input: {
  id: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["REGISTRAR", "ADMIN"]);
    const parsed = idSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid announcement ID." };
    }

    const existing = await prisma.announcement.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, status: true, title: true },
    });
    if (!existing) {
      return { ok: false, error: "Announcement not found." };
    }
    if (existing.status !== "DRAFT") {
      return {
        ok: false,
        error: "Only DRAFT announcements can be deleted. Archive published items instead.",
      };
    }

    await prisma.announcement.delete({ where: { id: existing.id } });

    await logActivity({
      actorId: actor.id,
      action: "ANNOUNCEMENT_DRAFT_DELETED",
      entityType: "Announcement",
      entityId: existing.id,
      metadata: { title: existing.title },
    });

    revalidateAnnouncements();
    return { ok: true, message: `Deleted draft "${existing.title}".` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to delete draft announcement." };
  }
}
