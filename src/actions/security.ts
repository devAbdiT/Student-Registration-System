"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { auth } from "@/lib/auth";
import { AuthorizationError, requireUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { evaluatePasswordPolicy } from "@/lib/security-core";

const revokeSessionSchema = z.object({
  sessionId: z.string().trim().min(1, "Session ID is required."),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: z.string().superRefine((val, ctx) => {
      const check = evaluatePasswordPolicy(val);
      for (const message of check.errors) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    }),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "New passwords do not match.",
  });

export async function revokeSessionAction(input: {
  sessionId: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const user = await requireUser();
    const parsed = revokeSessionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid session ID." };
    }

    // Ownership check is enforced directly in the WHERE clause.
    const deleted = await prisma.session.deleteMany({
      where: { id: parsed.data.sessionId, userId: user.id },
    });

    if (deleted.count === 0) {
      return { ok: false, error: "Session not found." };
    }

    await logActivity({
      actorId: user.id,
      action: "SESSION_REVOKED",
      entityType: "Session",
      entityId: parsed.data.sessionId,
    });

    revalidatePath("/dashboard/security");
    return { ok: true, message: "Session revoked." };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to revoke session." };
  }
}

export async function signOutEverywhereAction(): Promise<void> {
  const user = await requireUser();

  await prisma.session.deleteMany({
    where: { userId: user.id },
  });

  await logActivity({
    actorId: user.id,
    action: "SESSION_REVOKED_ALL",
    entityType: "User",
    entityId: user.id,
  });

  await auth.api.signOut({
    headers: await headers(),
  });

  redirect("/login");
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const user = await requireUser();
    const limit = await checkSharedRateLimit({
      key: `change-password:${user.id}`,
      limit: 5,
      windowMs: 60_000,
    });
    if (!limit.allowed) {
      return {
        ok: false,
        error: `Too many password change attempts. Please wait ${limit.retryAfterSeconds} seconds.`,
      };
    }

    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid password input.",
      };
    }

    const account = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
      select: { id: true, password: true },
    });

    if (!account?.password) {
      return { ok: false, error: "Password account not found." };
    }

    const matches = await bcrypt.compare(
      parsed.data.currentPassword,
      account.password
    );
    if (!matches) {
      return { ok: false, error: "Current password is incorrect." };
    }

    const currentSession = await auth.api.getSession({
      headers: await headers(),
    });
    const newHash = await bcrypt.hash(parsed.data.newPassword, 10);

    await prisma.$transaction([
      prisma.account.update({
        where: { id: account.id },
        data: { password: newHash },
      }),
      // Revoke every other active session when password changes.
      prisma.session.deleteMany({
        where: {
          userId: user.id,
          ...(currentSession?.session?.id
            ? { id: { not: currentSession.session.id } }
            : {}),
        },
      }),
    ]);

    await logActivity({
      actorId: user.id,
      action: "PASSWORD_CHANGED",
      entityType: "User",
      entityId: user.id,
    });

    revalidatePath("/dashboard/security");
    return {
      ok: true,
      message: "Password updated. All other active sessions have been signed out.",
    };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to change password." };
  }
}
