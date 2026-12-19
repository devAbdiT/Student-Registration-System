-- CreateEnum
CREATE TYPE "CalendarEventStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED');

-- AlterTable
ALTER TABLE "RegistrationPolicy" ADD COLUMN     "gradeSubmissionDeadline" TIMESTAMP(3),
ADD COLUMN     "requireAdvisorApproval" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "CalendarEvent" ADD COLUMN     "academicYearId" TEXT,
ADD COLUMN     "status" "CalendarEventStatus" NOT NULL DEFAULT 'DRAFT';

-- CreateIndex
CREATE INDEX "CalendarEvent_academicYearId_idx" ON "CalendarEvent"("academicYearId");

-- CreateIndex
CREATE INDEX "CalendarEvent_status_idx" ON "CalendarEvent"("status");

-- AddForeignKey
ALTER TABLE "CalendarEvent" ADD CONSTRAINT "CalendarEvent_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

