import { z } from "zod";

/**
 * Safe regex validator so a bad env var cannot crash login/sign-up unexpectedly.
 */
const optionalRegexSchema = z
  .string()
  .trim()
  .optional()
  .refine(
    (val) => {
      if (!val) return true;
      try {
        new RegExp(val, "i");
        return true;
      } catch {
        return false;
      }
    },
    { message: "Must be a valid regular expression." }
  );

export const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .trim()
    .min(1, "DATABASE_URL is required.")
    .refine(
      (val) =>
        val.startsWith("postgres://") || val.startsWith("postgresql://"),
      { message: "DATABASE_URL must start with postgres:// or postgresql://." }
    ),
  BETTER_AUTH_SECRET: z
    .string()
    .trim()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters long."),
  BETTER_AUTH_URL: z
    .string()
    .trim()
    .url("BETTER_AUTH_URL must be a valid URL.")
    .optional(),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .trim()
    .url("NEXT_PUBLIC_APP_URL must be a valid URL.")
    .optional(),
  RESEND_API_KEY: z.string().trim().optional(),
  EMAIL_FROM: z.string().trim().optional(),
  NEXT_PUBLIC_STUDENT_ID_REGEX: optionalRegexSchema,
  STUDENT_ID_REGEX: optionalRegexSchema,
  NEXT_PUBLIC_STAFF_ID_REGEX: optionalRegexSchema,
  STAFF_ID_REGEX: optionalRegexSchema,
  MIN_PASS_GRADE_POINTS: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => {
        if (!val) return true;
        const n = Number(val);
        return Number.isFinite(n) && n >= 0;
      },
      { message: "MIN_PASS_GRADE_POINTS must be a non-negative number." }
    ),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
});

export type ValidatedServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Validates a plain env object and returns a clear, human-readable error
 * listing every invalid variable without printing secret values.
 */
export function parseServerEnv(
  rawEnv: Record<string, string | undefined>
): ValidatedServerEnv {
  const result = serverEnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid environment configuration:\n${details}\n` +
        `Copy .env.example to .env and fix the variables above (see docs/setup-guide.md).`
    );
  }
  return result.data;
}

let cachedEnv: ValidatedServerEnv | null = null;

/**
 * Reads and validates server environment variables once per process.
 */
export function getValidatedEnv(): ValidatedServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv(process.env);
  }
  return cachedEnv;
}

/**
 * Reads a required environment variable and throws a clear setup error if it is
 * missing or blank.
 */
export function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". ` +
        `Copy .env.example to .env and set ${name} (see docs/setup-guide.md).`
    );
  }
  return value;
}

export function getDatabaseUrl(): string {
  return getRequiredEnv("DATABASE_URL");
}
