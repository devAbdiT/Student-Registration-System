-- Additive migration for Phase P3: official academic rules, standing, programs, curricula, equivalencies
-- Rollback note: drop the new tables (in reverse FK order), drop added columns on StudentProfile/GradingScale/GradeBand, then drop the 3 new enums.

CREATE TYPE "AcademicStandingStatus" AS ENUM ('GOOD_STANDING', 'WARNING', 'PROBATION', 'DISMISSAL');
CREATE TYPE "GradeReplacementMode" AS ENUM ('LATEST_ATTEMPT', 'HIGHEST_GRADE', 'AVERAGE_ALL');
CREATE TYPE "CurriculumCourseCategory" AS ENUM ('REQUIRED', 'ELECTIVE');

-- Extend existing tables additively
ALTER TABLE "GradingScale" ADD COLUMN IF NOT EXISTS "academicYearId" TEXT;
CREATE INDEX IF NOT EXISTS "GradingScale_academicYearId_idx" ON "GradingScale"("academicYearId");
ALTER TABLE "GradingScale" ADD CONSTRAINT "GradingScale_academicYearId_fkey"
  FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "GradeBand" ADD COLUMN IF NOT EXISTS "countsInGpa" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "GradeBand" ADD COLUMN IF NOT EXISTS "isSpecial" BOOLEAN NOT NULL DEFAULT false;

-- Programs & Curricula
CREATE TABLE IF NOT EXISTS "Program" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "degreeLevel" TEXT NOT NULL DEFAULT 'BSc',
    "durationYears" INTEGER NOT NULL DEFAULT 5,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Program_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Program_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "Program_code_key" ON "Program"("code");
CREATE INDEX IF NOT EXISTS "Program_departmentId_idx" ON "Program"("departmentId");

CREATE TABLE IF NOT EXISTS "CurriculumVersion" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "versionLabel" TEXT NOT NULL,
    "effectiveYear" INTEGER NOT NULL,
    "totalCreditsRequired" INTEGER NOT NULL DEFAULT 150,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CurriculumVersion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CurriculumVersion_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "CurriculumVersion_programId_versionLabel_key" ON "CurriculumVersion"("programId", "versionLabel");
CREATE INDEX IF NOT EXISTS "CurriculumVersion_programId_isActive_idx" ON "CurriculumVersion"("programId", "isActive");

CREATE TABLE IF NOT EXISTS "CurriculumCourse" (
    "id" TEXT NOT NULL,
    "curriculumVersionId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "yearLevel" INTEGER NOT NULL,
    "term" "SemesterTerm" NOT NULL,
    "category" "CurriculumCourseCategory" NOT NULL DEFAULT 'REQUIRED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CurriculumCourse_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CurriculumCourse_curriculumVersionId_fkey" FOREIGN KEY ("curriculumVersionId") REFERENCES "CurriculumVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CurriculumCourse_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "CurriculumCourse_curriculumVersionId_courseId_key" ON "CurriculumCourse"("curriculumVersionId", "courseId");
CREATE INDEX IF NOT EXISTS "CurriculumCourse_curriculumVersionId_yearLevel_term_idx" ON "CurriculumCourse"("curriculumVersionId", "yearLevel", "term");

CREATE TABLE IF NOT EXISTS "CourseEquivalency" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "equivalentCourseId" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CourseEquivalency_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CourseEquivalency_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CourseEquivalency_equivalentCourseId_fkey" FOREIGN KEY ("equivalentCourseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CourseEquivalency_not_self" CHECK ("courseId" <> "equivalentCourseId")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CourseEquivalency_courseId_equivalentCourseId_key" ON "CourseEquivalency"("courseId", "equivalentCourseId");
CREATE INDEX IF NOT EXISTS "CourseEquivalency_equivalentCourseId_idx" ON "CourseEquivalency"("equivalentCourseId");

-- Link StudentProfile additively (nullable for safe rollout)
ALTER TABLE "StudentProfile" ADD COLUMN IF NOT EXISTS "programId" TEXT;
ALTER TABLE "StudentProfile" ADD COLUMN IF NOT EXISTS "curriculumVersionId" TEXT;
CREATE INDEX IF NOT EXISTS "StudentProfile_programId_idx" ON "StudentProfile"("programId");
CREATE INDEX IF NOT EXISTS "StudentProfile_curriculumVersionId_idx" ON "StudentProfile"("curriculumVersionId");
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_programId_fkey"
  FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_curriculumVersionId_fkey"
  FOREIGN KEY ("curriculumVersionId") REFERENCES "CurriculumVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Policies & Standing
CREATE TABLE IF NOT EXISTS "AcademicStandingPolicy" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "academicYearId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "goodStandingMinCgpa" DOUBLE PRECISION NOT NULL DEFAULT 2.0,
    "warningMinCgpa" DOUBLE PRECISION NOT NULL DEFAULT 1.75,
    "probationMinCgpa" DOUBLE PRECISION NOT NULL DEFAULT 1.5,
    "maxConsecutiveProbation" INTEGER NOT NULL DEFAULT 2,
    "autoCreateHoldOnProbation" BOOLEAN NOT NULL DEFAULT false,
    "autoCreateHoldOnDismissal" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicStandingPolicy_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AcademicStandingPolicy_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "AcademicStandingPolicy_name_key" ON "AcademicStandingPolicy"("name");
CREATE INDEX IF NOT EXISTS "AcademicStandingPolicy_academicYearId_idx" ON "AcademicStandingPolicy"("academicYearId");

CREATE TABLE IF NOT EXISTS "AcademicStandingRecord" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "semesterId" TEXT NOT NULL,
    "sgpa" DOUBLE PRECISION NOT NULL,
    "cgpa" DOUBLE PRECISION NOT NULL,
    "calculatedStanding" "AcademicStandingStatus" NOT NULL,
    "finalStanding" "AcademicStandingStatus" NOT NULL,
    "consecutiveProbationCount" INTEGER NOT NULL DEFAULT 0,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "notes" TEXT,
    "autoHoldCreated" BOOLEAN NOT NULL DEFAULT false,
    "holdId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AcademicStandingRecord_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AcademicStandingRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "AcademicStandingRecord_semesterId_fkey" FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "AcademicStandingRecord_studentId_semesterId_key" ON "AcademicStandingRecord"("studentId", "semesterId");
CREATE INDEX IF NOT EXISTS "AcademicStandingRecord_semesterId_finalStanding_idx" ON "AcademicStandingRecord"("semesterId", "finalStanding");

CREATE TABLE IF NOT EXISTS "StandingCreditLimit" (
    "id" TEXT NOT NULL,
    "standing" "AcademicStandingStatus" NOT NULL,
    "minCredits" INTEGER NOT NULL,
    "maxCredits" INTEGER NOT NULL,
    "summerMaxCredits" INTEGER NOT NULL DEFAULT 8,
    "overloadMinCgpa" DOUBLE PRECISION,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StandingCreditLimit_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StandingCreditLimit_standing_key" ON "StandingCreditLimit"("standing");

CREATE TABLE IF NOT EXISTS "RetakePolicy" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "academicYearId" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "replacementMode" "GradeReplacementMode" NOT NULL DEFAULT 'LATEST_ATTEMPT',
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "retakeEligibleLetters" TEXT NOT NULL DEFAULT 'D,F,NG',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RetakePolicy_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "RetakePolicy_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "RetakePolicy_name_key" ON "RetakePolicy"("name");
CREATE INDEX IF NOT EXISTS "RetakePolicy_academicYearId_idx" ON "RetakePolicy"("academicYearId");
