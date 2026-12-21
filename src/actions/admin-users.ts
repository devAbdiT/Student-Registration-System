"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  changeUserRoleSchema,
  userIdSchema,
  type ChangeUserRoleInput,
  type UserIdInput,
} from "@/lib/validations/admin-users";

export type AdminActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

function handleActionError(error: unknown): AdminActionResult {
  if (error instanceof AuthorizationError) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: "Unable to complete action." };
}

export async function approveUserAction(
  input: UserIdInput
): Promise<AdminActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = userIdSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid user ID." };
    }

    const target = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, email: true, role: true, status: true },
    });

    if (!target) {
      return { ok: false, error: "User not found." };
    }

    if (target.role === "ADMIN" && target.status === "ACTIVE") {
      const activeAdminCount = await prisma.user.count({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      if (activeAdminCount <= 1) {
        return {
          ok: false,
          error: "Cannot deactivate the last active administrator.",
        };
      }
    }

    await prisma.user.update({
      where: { id: target.id },
      data: { status: "ACTIVE" },
    });

    await logActivity({
      actorId: actor.id,
      action: "USER_APPROVED",
      entityType: "User",
      entityId: target.id,
      metadata: {
        email: target.email,
        previousStatus: target.status,
        newStatus: "ACTIVE",
      },
    });

    revalidatePath("/dashboard/admin");
    return { ok: true, message: `${target.email} is now active.` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function deactivateUserAction(
  input: UserIdInput
): Promise<AdminActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = userIdSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid user ID." };
    }

    if (parsed.data.userId === actor.id) {
      return { ok: false, error: "You cannot deactivate your own account." };
    }

    const target = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, email: true, role: true, status: true },
    });

    if (!target) {
      return { ok: false, error: "User not found." };
    }

    if (target.role === "ADMIN" && target.status === "ACTIVE") {
      const activeAdminCount = await prisma.user.count({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      if (activeAdminCount <= 1) {
        return {
          ok: false,
          error: "Cannot deactivate the last active administrator.",
        };
      }
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: target.id },
        data: { status: "DEACTIVATED" },
      }),
      prisma.session.deleteMany({
        where: { userId: target.id },
      }),
    ]);

    await logActivity({
      actorId: actor.id,
      action: "USER_DEACTIVATED",
      entityType: "User",
      entityId: target.id,
      metadata: {
        email: target.email,
        previousStatus: target.status,
        newStatus: "DEACTIVATED",
      },
    });

    revalidatePath("/dashboard/admin");
    return { ok: true, message: `${target.email} has been deactivated.` };
  } catch (error) {
    return handleActionError(error);
  }
}

export async function changeUserRoleAction(
  input: ChangeUserRoleInput
): Promise<AdminActionResult> {
  try {
    const actor = await requireRole("ADMIN");
    const parsed = changeUserRoleSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid user or role." };
    }

    if (parsed.data.userId === actor.id && parsed.data.role !== "ADMIN") {
      return {
        ok: false,
        error: "You cannot remove your own ADMIN role.",
      };
    }

    const target = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true, email: true, role: true, status: true },
    });

    if (!target) {
      return { ok: false, error: "User not found." };
    }

    if (target.role === parsed.data.role) {
      return { ok: true, message: "Role is unchanged." };
    }

    if (
      target.role === "ADMIN" &&
      parsed.data.role !== "ADMIN" &&
      target.status === "ACTIVE"
    ) {
      const activeAdminCount = await prisma.user.count({
        where: { role: "ADMIN", status: "ACTIVE" },
      });
      if (activeAdminCount <= 1) {
        return {
          ok: false,
          error: "Cannot demote the last active administrator.",
        };
      }
    }

    await prisma.user.update({
      where: { id: target.id },
      data: { role: parsed.data.role },
    });

    await logActivity({
      actorId: actor.id,
      action: "USER_ROLE_CHANGED",
      entityType: "User",
      entityId: target.id,
      metadata: {
        email: target.email,
        previousRole: target.role,
        newRole: parsed.data.role,
      },
    });

    revalidatePath("/dashboard/admin");
    return {
      ok: true,
      message: `Updated ${target.email} to ${parsed.data.role}.`,
    };
  } catch (error) {
    return handleActionError(error);
  }
}
