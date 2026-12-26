-- Additive migration for Phase P7: DB job queue, notification preferences, delivery logs, targeted announcements
-- Rollback note: drop NotificationDeliveryLog, NotificationPreference, BackgroundJob; drop added Announcement columns; drop 3 new enums.

CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL', 'SMS');
CREATE TYPE "NotificationEventType" AS ENUM (
  'REGISTRATION_CONFIRMED',
  'WAITLIST_PROMOTED',
  'REQUEST_DECISION',
  'GRADE_PUBLISHED',
  'HIGH_PRIORITY_ANNOUNCEMENT',
  'DEADLINE_REMINDER',
  'FEEDBACK_RESPONSE'
);

ALTER TABLE "Announcement"
  ADD COLUMN IF NOT EXISTS "targetDepartmentId" TEXT,
  ADD COLUMN IF NOT EXISTS "targetYearLevel" INTEGER,
  ADD COLUMN IF NOT EXISTS "scheduledPublishAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "attachmentObjectKey" TEXT;

CREATE INDEX IF NOT EXISTS "Announcement_targetDepartmentId_idx" ON "Announcement"("targetDepartmentId");
CREATE INDEX IF NOT EXISTS "Announcement_scheduledPublishAt_idx" ON "Announcement"("scheduledPublishAt");

CREATE TABLE IF NOT EXISTS "BackgroundJob" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "nextRunAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" TEXT,
    "lockedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "BackgroundJob_idempotencyKey_key" ON "BackgroundJob"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "BackgroundJob_status_nextRunAt_idx" ON "BackgroundJob"("status", "nextRunAt");
CREATE INDEX IF NOT EXISTS "BackgroundJob_type_status_idx" ON "BackgroundJob"("type", "status");

CREATE TABLE IF NOT EXISTS "NotificationPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventType" "NotificationEventType" NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "NotificationPreference_userId_eventType_channel_key" ON "NotificationPreference"("userId", "eventType", "channel");
CREATE INDEX IF NOT EXISTS "NotificationPreference_userId_idx" ON "NotificationPreference"("userId");

CREATE TABLE IF NOT EXISTS "NotificationDeliveryLog" (
    "id" TEXT NOT NULL,
    "jobId" TEXT,
    "userId" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "eventType" "NotificationEventType" NOT NULL,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "NotificationDeliveryLog_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "NotificationDeliveryLog_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "BackgroundJob"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "NotificationDeliveryLog_userId_sentAt_idx" ON "NotificationDeliveryLog"("userId", "sentAt");
CREATE INDEX IF NOT EXISTS "NotificationDeliveryLog_jobId_idx" ON "NotificationDeliveryLog"("jobId");
