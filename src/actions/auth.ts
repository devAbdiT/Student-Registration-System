"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { isEmailServiceConfigured } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import {
  checkSharedRateLimit,
  clearLoginLockout,
  getClientIpFromHeaders,
  getLoginLockoutStatus,
  recordFailedLogin,
} from "@/lib/rate-limit";
import { isSelfSignupEnabled } from "@/lib/services/import-export-core";
import { getRoleDashboardPath } from "@/lib/session";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signUpSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type ResetPasswordInput,
  type SignUpInput,
} from "@/lib/validations/auth";

export type AuthActionResult =
  | { ok: true; redirectTo?: string; pendingApproval?: boolean; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

const RATE_LIMIT_WINDOW_MS = 60_000;
const LOGIN_LIMIT = 5;
const SIGNUP_LIMIT = 5;
const RESET_LIMIT = 5;

export async function signUpAction(input: SignUpInput): Promise<AuthActionResult> {
  if (!isSelfSignupEnabled()) {
    return {
      ok: false,
      error:
        "Self-registration is currently disabled. Please use the invitation link provided by the registrar.",
    };
  }

  const reqHeaders = await headers();
  const ip = getClientIpFromHeaders(reqHeaders);
  const limit = await checkSharedRateLimit({
    key: `signup:${ip}`,
    limit: SIGNUP_LIMIT,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Too many sign-up attempts. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
    };
  }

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
      error: "Unable to create account with the provided details.",
    };
  }

  const existingId = await prisma.user.findUnique({
    where: { institutionalId },
    select: { id: true },
  });
  if (existingId) {
    return {
      ok: false,
      error: "Unable to create account with the provided details.",
    };
  }

  try {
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
      if (isEmailServiceConfigured()) {
        return {
          ok: true,
          pendingApproval: true,
          message:
            "Account created. Please verify your email address using the link we sent before signing in.",
        };
      }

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
  const reqHeaders = await headers();
  const ip = getClientIpFromHeaders(reqHeaders);
  const limit = await checkSharedRateLimit({
    key: `login:${ip}`,
    limit: LOGIN_LIMIT,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Too many login attempts. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
    };
  }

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

  const lockout = await getLoginLockoutStatus(email);
  if (lockout.locked) {
    return {
      ok: false,
      error: `Too many failed attempts. Please wait ${lockout.retryAfterSeconds} seconds and try again.`,
    };
  }

  try {
    const result = await auth.api.signInEmail({
      body: { email, password },
      headers: reqHeaders,
    });

    await clearLoginLockout(email);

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

    const failed = await recordFailedLogin(email);
    if (failed.lockoutSeconds > 0) {
      return {
        ok: false,
        error: `Invalid email or password. Account temporarily slowed — try again in ${failed.lockoutSeconds} seconds.`,
      };
    }

    return {
      ok: false,
      error: "Invalid email or password.",
    };
  }
}

export async function forgotPasswordAction(
  input: ForgotPasswordInput
): Promise<AuthActionResult> {
  const reqHeaders = await headers();
  const ip = getClientIpFromHeaders(reqHeaders);
  const limit = await checkSharedRateLimit({
    key: `forgot:${ip}`,
    limit: RESET_LIMIT,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Too many password reset requests. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
    };
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Enter a valid email address.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  try {
    await auth.api.requestPasswordReset({
      body: {
        email: parsed.data.email,
        redirectTo: `${baseUrl}/reset-password`,
      },
      headers: reqHeaders,
    });
  } catch {
    // Intentionally swallow errors so we never reveal whether an email exists
  }

  return {
    ok: true,
    message:
      "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function resetPasswordAction(
  input: ResetPasswordInput
): Promise<AuthActionResult> {
  const reqHeaders = await headers();
  const ip = getClientIpFromHeaders(reqHeaders);
  const limit = await checkSharedRateLimit({
    key: `reset:${ip}`,
    limit: RESET_LIMIT,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Too many reset attempts. Please wait ${limit.retryAfterSeconds} seconds and try again.`,
    };
  }

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please fix the highlighted form errors.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await auth.api.resetPassword({
      body: {
        token: parsed.data.token,
        newPassword: parsed.data.newPassword,
      },
      headers: reqHeaders,
    });

    return {
      ok: true,
      message: "Your password has been reset. You can now sign in.",
      redirectTo: "/login",
    };
  } catch (error) {
    if (error instanceof APIError) {
      return {
        ok: false,
        error:
          "This password reset link is invalid, expired, or has already been used.",
      };
    }

    return {
      ok: false,
      error: "Unable to reset password. Please request a new reset link.",
    };
  }
}

export async function logoutAction(): Promise<void> {
  await auth.api.signOut({
    headers: await headers(),
  });
  redirect("/login");
}
