import bcrypt from "bcryptjs";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { getRequiredEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { getStaffIdRegex, getStudentIdRegex } from "@/lib/validations/auth";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: getRequiredEnv("BETTER_AUTH_SECRET"),
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    password: {
      hash: async (password: string) => bcrypt.hash(password, 10),
      verify: async ({ hash, password }: { hash: string; password: string }) =>
        bcrypt.compare(password, hash),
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
  plugins: [nextCookies()],
});
