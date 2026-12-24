-- Additive migration for Phase P5: assessments, grade appeals, and verifiable transcripts
-- Rollback note: drop IssuedTranscript, GradeAppeal, AssessmentScore, AssessmentComponent, then drop GradeAppealStatus and TranscriptStatus enums.

CREATE TYPE "GradeAppealStatus" AS ENUM ('SUBMITTED', 'INSTRUCTOR_RESPONDED', 'APPROVED', 'REJECTED');
CREATE TYPE "TranscriptStatus" AS ENUM ('VALID', 'REVOKED');

CREATE TABLE IF NOT EXISTS "AssessmentComponent" (
    "id" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'QUIZ',
    "weight" DOUBLE PRECISION NOT NULL,
    "maxScore" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssessmentComponent_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AssessmentComponent_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "CourseOffering"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AssessmentComponent_weight_positive" CHECK ("weight" > 0 AND "weight" <= 100),
    CONSTRAINT "AssessmentComponent_maxScore_positive" CHECK ("maxScore" > 0)
);
CREATE INDEX IF NOT EXISTS "AssessmentComponent_offeringId_idx" ON "AssessmentComponent"("offeringId");

CREATE TABLE IF NOT EXISTS "AssessmentScore" (
    "id" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssessmentScore_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AssessmentScore_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "AssessmentComponent"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AssessmentScore_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "Registration"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AssessmentScore_score_non_negative" CHECK ("score" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "AssessmentScore_componentId_registrationId_key" ON "AssessmentScore"("componentId", "registrationId");
CREATE INDEX IF NOT EXISTS "AssessmentScore_registrationId_idx" ON "AssessmentScore"("registrationId");

CREATE TABLE IF NOT EXISTS "GradeAppeal" (
    "id" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "deadlineAt" TIMESTAMP(3) NOT NULL,
    "status" "GradeAppealStatus" NOT NULL DEFAULT 'SUBMITTED',
    "instructorResponse" TEXT,
    "instructorRespondedById" TEXT,
    "instructorRespondedAt" TIMESTAMP(3),
    "headDecisionComment" TEXT,
    "headDecidedById" TEXT,
    "headDecidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GradeAppeal_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "GradeAppeal_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GradeAppeal_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "GradeAppeal_gradeId_idx" ON "GradeAppeal"("gradeId");
CREATE INDEX IF NOT EXISTS "GradeAppeal_studentId_status_idx" ON "GradeAppeal"("studentId", "status");

CREATE TABLE IF NOT EXISTS "IssuedTranscript" (
    "id" TEXT NOT NULL,
    "serialNumber" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "issuedById" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cgpaAtIssue" DOUBLE PRECISION NOT NULL,
    "standingAtIssue" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "status" "TranscriptStatus" NOT NULL DEFAULT 'VALID',
    "revokedById" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokeReason" TEXT,
    CONSTRAINT "IssuedTranscript_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "IssuedTranscript_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "IssuedTranscript_serialNumber_key" ON "IssuedTranscript"("serialNumber");
CREATE INDEX IF NOT EXISTS "IssuedTranscript_studentId_idx" ON "IssuedTranscript"("studentId");
CREATE INDEX IF NOT EXISTS "IssuedTranscript_status_idx" ON "IssuedTranscript"("status");
