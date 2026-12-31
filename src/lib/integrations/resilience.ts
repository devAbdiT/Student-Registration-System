/**
 * Shared timeout, retry, and friendly outage error helper for all external
 * university integrations (SSO, Finance, Library, Payment, Webhooks).
 */

export class IntegrationUnavailableError extends Error {
  readonly integrationName: string;

  constructor(integrationName: string, detail?: string) {
    super(
      detail ||
        `${integrationName} is temporarily unavailable. Please try again later.`
    );
    this.name = "IntegrationUnavailableError";
    this.integrationName = integrationName;
  }
}

export async function withTimeoutAndRetry<T>(params: {
  name: string;
  fn: () => Promise<T>;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}): Promise<T> {
  const timeoutMs = params.timeoutMs ?? 4_000;
  const maxAttempts = Math.max(1, (params.retries ?? 2) + 1);
  const baseDelayMs = params.retryDelayMs ?? 150;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        params.fn(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`${params.name} timed out after ${timeoutMs}ms`)),
            timeoutMs
          );
        }),
      ]);
      return result;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, baseDelayMs * attempt));
      }
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  throw new IntegrationUnavailableError(
    params.name,
    `${params.name} is temporarily unavailable after ${maxAttempts} attempts. ${
      lastError instanceof Error ? "" : ""
    }`.trim()
  );
}
