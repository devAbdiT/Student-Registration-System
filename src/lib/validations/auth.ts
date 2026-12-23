import { z } from "zod";
import { evaluatePasswordPolicy } from "@/lib/security-core";

export const SIGNUP_ROLES = ["STUDENT", "INSTRUCTOR", "REGISTRAR"] as const;
export type SignUpRole = (typeof SIGNUP_ROLES)[number];

const DEFAULT_STUDENT_ID_PATTERN = "^JIT\\/STD\\/\\d{4}\\/\\d{3,4}$";
const DEFAULT_STAFF_ID_PATTERN = "^JIT\\/(INS|REG)\\/\\d{3,4}$";

export function getStudentIdRegex(): RegExp {
  const raw =
    process.env.NEXT_PUBLIC_STUDENT_ID_REGEX?.trim() ||
    process.env.STUDENT_ID_REGEX?.trim() ||
    DEFAULT_STUDENT_ID_PATTERN;
  try {
    return new RegExp(raw, "i");
  } catch {
    return new RegExp(DEFAULT_STUDENT_ID_PATTERN, "i");
  }
}

export function getStaffIdRegex(): RegExp {
  const raw =
    process.env.NEXT_PUBLIC_STAFF_ID_REGEX?.trim() ||
    process.env.STAFF_ID_REGEX?.trim() ||
    DEFAULT_STAFF_ID_PATTERN;
  try {
    return new RegExp(raw, "i");
  } catch {
    return new RegExp(DEFAULT_STAFF_ID_PATTERN, "i");
  }
}

export const STUDENT_ID_HINT = "e.g. JIT/STD/2025/001";
export const STAFF_ID_HINT = "e.g. JIT/INS/001 or JIT/REG/001";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const signUpSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(100, "Full name must be 100 characters or fewer."),
    email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
    password: z.string().superRefine((val, ctx) => {
      const check = evaluatePasswordPolicy(val);
      for (const message of check.errors) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    }),
    role: z.enum(SIGNUP_ROLES, {
      message: "Select Student, Instructor, or Registrar.",
    }),
    institutionalId: z
      .string()
      .trim()
      .min(3, "Institutional ID is required.")
      .transform((val) => val.toUpperCase()),
  })
  .superRefine((data, ctx) => {
    if (data.role === "STUDENT") {
      if (!getStudentIdRegex().test(data.institutionalId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["institutionalId"],
          message: `Student ID must match the required format (${STUDENT_ID_HINT}).`,
        });
      }
    } else if (!getStaffIdRegex().test(data.institutionalId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["institutionalId"],
        message: `Staff ID must match the required format (${STAFF_ID_HINT}).`,
      });
    }
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(1, "Reset token is missing or invalid."),
    newPassword: z.string().superRefine((val, ctx) => {
      const check = evaluatePasswordPolicy(val);
      for (const message of check.errors) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    }),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
