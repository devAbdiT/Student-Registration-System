-- Additive migration for Phase P1 security hardening
-- Rollback note: drop triggers/functions first, then drop the 3 new tables and User.twoFactorEnabled column.

-- 1. Two-factor authentication support (Better Auth twoFactor plugin)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "TwoFactor" (
    "id" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "TwoFactor_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TwoFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "TwoFactor_userId_idx" ON "TwoFactor"("userId");
CREATE INDEX IF NOT EXISTS "TwoFactor_secret_idx" ON "TwoFactor"("secret");

-- 2. Shared PostgreSQL-backed rate limiting (works across multiple server instances)
CREATE TABLE IF NOT EXISTS "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "resetAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

CREATE INDEX IF NOT EXISTS "RateLimitBucket_resetAt_idx" ON "RateLimitBucket"("resetAt");

-- 3. Persistent login lockout with growing delays
CREATE TABLE IF NOT EXISTS "LoginLockout" (
    "email" TEXT NOT NULL,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "lastFailedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoginLockout_pkey" PRIMARY KEY ("email")
);

CREATE INDEX IF NOT EXISTS "LoginLockout_lockedUntil_idx" ON "LoginLockout"("lockedUntil");

-- 4. Make ActivityLog append-only at the database level (no UPDATE or DELETE allowed)
CREATE OR REPLACE FUNCTION prevent_activity_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'ActivityLog is append-only: % is not permitted.', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "ActivityLog_append_only_update" ON "ActivityLog";
CREATE TRIGGER "ActivityLog_append_only_update"
BEFORE UPDATE ON "ActivityLog"
FOR EACH ROW EXECUTE FUNCTION prevent_activity_log_mutation();

DROP TRIGGER IF EXISTS "ActivityLog_append_only_delete" ON "ActivityLog";
CREATE TRIGGER "ActivityLog_append_only_delete"
BEFORE DELETE ON "ActivityLog"
FOR EACH ROW EXECUTE FUNCTION prevent_activity_log_mutation();
