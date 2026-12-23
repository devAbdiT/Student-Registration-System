import bcrypt from "bcryptjs";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { isEmailServiceConfigured, sendTransactionalEmail } from "@/lib/email";
import { getValidatedEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { getStaffIdRegex, getStudentIdRegex } from "@/lib/validations/auth";

const env = getValidatedEnv();

export const auth = betterAuth({
  appName: "JIT Student Registration System",
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL || "http://localhost:3000",
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh expiry once per day
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 5 },
      "/reset-password": { window: 60, max: 5 },
    },
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    requireEmailVerification: isEmailServiceConfigured(),
    resetPasswordTokenExpiresIn: 3600,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendTransactionalEmail({
        to: user.email,
        subject: "JIT Student Registration System — Password Reset",
        text: `Use the link below to reset your password (expires in 1 hour and works once):\n${url}`,
        link: url,
      });
    },
    password: {
      hash: async (password: string) => bcrypt.hash(password, 10),
      verify: async ({ hash, password }: { hash: string; password: string }) =>
        bcrypt.compare(password, hash),
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: false,
    expiresIn: 86400,
    sendVerificationEmail: async ({ user, url }) => {
      await sendTransactionalEmail({
        to: user.email,
        subject: "JIT Student Registration System — Verify Your Email",
        text: `Verify your email address by opening this link:\n${url}`,
        link: url,
      });
    },
  },
  user: {
    additionalFields: {
      institutionalId: {
        type: "string",
        required: false,
      },
      role: {
        type: "string",
        required: false,
        defaultValue: "STUDENT",
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "PENDING",
      },
    },
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const requestedRole =
            typeof user.role === "string" ? user.role.toUpperCase() : "STUDENT";

          if (requestedRole === "ADMIN") {
            throw new APIError("FORBIDDEN", {
              message: "Self-registration as ADMIN is not permitted.",
            });
          }

          if (!["STUDENT", "INSTRUCTOR", "REGISTRAR"].includes(requestedRole)) {
            throw new APIError("BAD_REQUEST", {
              message: "Invalid account role.",
            });
          }

          const institutionalId =
            typeof user.institutionalId === "string"
              ? user.institutionalId.trim().toUpperCase()
              : "";

          if (!institutionalId) {
            throw new APIError("BAD_REQUEST", {
              message: "Institutional ID is required.",
            });
          }

          if (requestedRole === "STUDENT") {
            if (!getStudentIdRegex().test(institutionalId)) {
              throw new APIError("BAD_REQUEST", {
                message: "Invalid student institutional ID format.",
              });
            }
          } else if (!getStaffIdRegex().test(institutionalId)) {
            throw new APIError("BAD_REQUEST", {
              message: "Invalid staff institutional ID format.",
            });
          }

          return {
            data: {
              ...user,
              role: requestedRole,
              institutionalId,
              // Students are activated on sign-up; staff remain PENDING until approved
              status: requestedRole === "STUDENT" ? "ACTIVE" : "PENDING",
            },
          };
        },
      },
      update: {
        before: async (user) => {
          // Block self-service changes to privileged fields via Better Auth APIs.
          // Admin role/status updates go directly through Prisma in admin-users.ts.
          if (
            "role" in user ||
            "status" in user ||
            "institutionalId" in user ||
            "twoFactorEnabled" in user
          ) {
            throw new APIError("FORBIDDEN", {
              message:
                "You cannot modify your role, account status, institutional ID, or 2FA flag directly.",
            });
          }
          return { data: user };
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const dbUser = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { status: true },
          });

          if (!dbUser || dbUser.status !== "ACTIVE") {
            throw new APIError("FORBIDDEN", {
              message:
                dbUser?.status === "PENDING"
                  ? "Your account is pending administrator approval."
                  : "Your account is not active. Please contact the administrator.",
            });
          }
        },
      },
    },
  },
  plugins: [
    twoFactor({
      issuer: "JIT Student Registration System",
    }),
    nextCookies(),
  ],
});
