import { redactSensitiveMetadata } from "@/lib/permissions-core";

export type LogLevel = "info" | "warn" | "error";

/**
 * Structured JSON logger that automatically redacts sensitive metadata keys
 * (passwords, tokens, secrets, cookies, auth headers).
 */
export function logEvent(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(context
      ? { context: redactSensitiveMetadata(context) as Record<string, unknown> }
      : {}),
  };

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}
