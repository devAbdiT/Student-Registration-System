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
