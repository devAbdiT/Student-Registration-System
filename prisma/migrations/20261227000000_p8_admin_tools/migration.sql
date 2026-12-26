-- Additive migration for Phase P8: admin tools, delegations, settings, rollover, soft-delete, data requests
-- Rollback note: drop ScheduledReport, PersonalDataRequest, SemesterRolloverRun, SystemSetting, ActingDelegation, RolePermission; drop deletedAt columns; drop DataRequestStatus and DataRequestType enums.

CREATE TYPE "DataRequestType" AS ENUM ('EXPORT', 'DELETION');
CREATE TYPE "DataRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');

ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "Announcement" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "RolePermission" (
    "id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "permission" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "RolePermission_role_permission_key" ON "RolePermission"("role", "permission");
CREATE INDEX IF NOT EXISTS "RolePermission_role_idx" ON "RolePermission"("role");

CREATE TABLE IF NOT EXISTS "ActingDelegation" (
    "id" TEXT NOT NULL,
    "delegatorId" TEXT NOT NULL,
    "delegateId" TEXT NOT NULL,
    "roleLabel" TEXT NOT NULL,
    "departmentId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActingDelegation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ActingDelegation_valid_dates" CHECK ("endsAt" > "startsAt")
);
CREATE INDEX IF NOT EXISTS "ActingDelegation_delegateId_isActive_idx" ON "ActingDelegation"("delegateId", "isActive");
CREATE INDEX IF NOT EXISTS "ActingDelegation_endsAt_idx" ON "ActingDelegation"("endsAt");

CREATE TABLE IF NOT EXISTS "SystemSetting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SystemSetting_pkey" PRIMARY KEY ("key")
);

CREATE TABLE IF NOT EXISTS "SemesterRolloverRun" (
    "id" TEXT NOT NULL,
    "fromSemesterId" TEXT NOT NULL,
    "toSemesterId" TEXT NOT NULL,
    "isDryRun" BOOLEAN NOT NULL DEFAULT true,
    "unpublishedSheetsCount" INTEGER NOT NULL DEFAULT 0,
    "promotedStudentsCount" INTEGER NOT NULL DEFAULT 0,
    "carriedHoldsCount" INTEGER NOT NULL DEFAULT 0,
    "executedById" TEXT NOT NULL,
    "summary" JSONB,
    "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SemesterRolloverRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SemesterRolloverRun_fromSemesterId_toSemesterId_idx" ON "SemesterRolloverRun"("fromSemesterId", "toSemesterId");

CREATE TABLE IF NOT EXISTS "PersonalDataRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "DataRequestType" NOT NULL,
    "status" "DataRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PersonalDataRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PersonalDataRequest_userId_status_idx" ON "PersonalDataRequest"("userId", "status");
CREATE INDEX IF NOT EXISTS "PersonalDataRequest_status_idx" ON "PersonalDataRequest"("status");

CREATE TABLE IF NOT EXISTS "ScheduledReport" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "reportType" TEXT NOT NULL,
    "cronExpr" TEXT NOT NULL,
    "recipients" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScheduledReport_pkey" PRIMARY KEY ("id")
);
