-- Additive migration for Phase P4: full student profile, private documents, bulk imports, invitations
-- Rollback note: drop AccountInvitation, ImportJob, StudentDocument; drop added columns on StudentProfile; drop 3 new enums.

CREATE TYPE "StudentAcademicStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'WITHDRAWN', 'GRADUATED');
CREATE TYPE "ImportEntityType" AS ENUM ('STUDENTS', 'INSTRUCTORS', 'COURSES', 'OFFERINGS', 'ENROLLMENTS', 'HISTORICAL_GRADES');
CREATE TYPE "ImportJobStatus" AS ENUM ('PREVIEWED', 'COMPLETED', 'FAILED');

-- Extend StudentProfile additively
ALTER TABLE "StudentProfile"
  ADD COLUMN IF NOT EXISTS "academicStatus" "StudentAcademicStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "phone" TEXT,
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "dateOfBirth" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "gender" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactName" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactRelation" TEXT,
  ADD COLUMN IF NOT EXISTS "photoObjectKey" TEXT;

-- Private student documents (stored outside public/)
CREATE TABLE IF NOT EXISTS "StudentDocument" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "documentType" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "objectKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StudentDocument_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StudentDocument_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "StudentDocument_objectKey_key" ON "StudentDocument"("objectKey");
CREATE INDEX IF NOT EXISTS "StudentDocument_studentId_idx" ON "StudentDocument"("studentId");

-- Bulk import job audit records
CREATE TABLE IF NOT EXISTS "ImportJob" (
    "id" TEXT NOT NULL,
    "entityType" "ImportEntityType" NOT NULL,
    "fileName" TEXT NOT NULL,
    "status" "ImportJobStatus" NOT NULL DEFAULT 'PREVIEWED',
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "validRows" INTEGER NOT NULL DEFAULT 0,
    "errorRows" INTEGER NOT NULL DEFAULT 0,
    "importedRows" INTEGER NOT NULL DEFAULT 0,
    "skippedRows" INTEGER NOT NULL DEFAULT 0,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    CONSTRAINT "ImportJob_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ImportJob_uploadedById_idx" ON "ImportJob"("uploadedById");
CREATE INDEX IF NOT EXISTS "ImportJob_entityType_createdAt_idx" ON "ImportJob"("entityType", "createdAt");

-- Single-use account provisioning invitations
CREATE TABLE IF NOT EXISTS "AccountInvitation" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "institutionalId" TEXT,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountInvitation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AccountInvitation_tokenHash_key" ON "AccountInvitation"("tokenHash");
CREATE INDEX IF NOT EXISTS "AccountInvitation_email_idx" ON "AccountInvitation"("email");
CREATE INDEX IF NOT EXISTS "AccountInvitation_expiresAt_idx" ON "AccountInvitation"("expiresAt");
