-- Allow academic holds to be marked as blocking or non-blocking
ALTER TABLE "AcademicHold" ADD COLUMN "isBlocking" BOOLEAN NOT NULL DEFAULT true;
