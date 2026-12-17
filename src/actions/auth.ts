"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRoleDashboardPath } from "@/lib/session";
import {
  loginSchema,
  signUpSchema,
  type LoginInput,
  type SignUpInput,
} from "@/lib/validations/auth";

export type AuthActionResult =
  | { ok: true; redirectTo?: string; pendingApproval?: boolean; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export async function signUpAction(input: SignUpInput): Promise<AuthActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted form errors.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { name, email, password, role, institutionalId } = parsed.data;

  const existingEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existingEmail) {
    return {
      ok: false,
      error: "An account with this email already exists.",
    };
  }

  const existingId = await prisma.user.findUnique({
    where: { institutionalId },
    select: { id: true },
  });
  if (existingId) {
    return {
      ok: false,
      error: "This institutional ID is already registered.",
    };
  }

  try {
    const reqHeaders = await headers();
    await auth.api.signUpEmail({
      body: {
        name,
        email,
        password,
        role,
        institutionalId,
      } as NonNullable<Parameters<typeof auth.api.signUpEmail>[0]>["body"],
      headers: reqHeaders,
    });

    if (role === "STUDENT") {
      await auth.api.signInEmail({
        body: { email, password },
        headers: reqHeaders,
      });

      return {
        ok: true,
        pendingApproval: false,
        redirectTo: getRoleDashboardPath("STUDENT"),
      };
    }

    return {
      ok: true,
      pendingApproval: true,
      message:
        "Your staff account has been created with PENDING status. An administrator must activate your account before you can sign in.",
    };
  } catch (error) {
    if (error instanceof APIError) {
      return {
        ok: false,
        error: error.message || "Unable to create account.",
      };
    }
    return {
      ok: false,
      error: "Unable to create account. Please try again.",
    };
  }
}

export async function loginAction(input: LoginInput): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a valid email and password.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;

  try {
    const reqHeaders = await headers();
    const result = await auth.api.signInEmail({
      body: { email, password },
      headers: reqHeaders,
    });

    const user = await prisma.user.findUnique({
      where: { id: result.user.id },
      select: { role: true, status: true },
    });

    if (!user || user.status !== "ACTIVE") {
      return {
        ok: false,
        error: "Your account is not active. Please contact the administrator.",
      };
    }

    return {
      ok: true,
      redirectTo: getRoleDashboardPath(user.role),
    };
  } catch (error) {
    if (error instanceof APIError && error.statusCode === 403) {
      return {
        ok: false,
        error: error.message || "Your account is not active.",
      };
    }

    // Always return a general message for wrong email or password
    return {
      ok: false,
      error: "Invalid email or password.",
    };
  }
}

export async function logoutAction(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  });
  redirect("/login");
}
