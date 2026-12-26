-- Additive migration for Phase P6: buildings, rooms, exam sessions, invigilators
-- Rollback note: drop ExamInvigilator, ExamSession, ScheduleSlot.roomId column, Room, Building, then RoomType enum.

CREATE TYPE "RoomType" AS ENUM ('LECTURE_HALL', 'LAB', 'SEMINAR', 'EXAM_HALL', 'AUDITORIUM');

CREATE TABLE IF NOT EXISTS "Building" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "campus" TEXT NOT NULL DEFAULT 'JIT Main Campus',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Building_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Building_code_key" ON "Building"("code");

CREATE TABLE IF NOT EXISTS "Room" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "roomType" "RoomType" NOT NULL DEFAULT 'LECTURE_HALL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Room_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Room_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Room_capacity_positive" CHECK ("capacity" > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "Room_buildingId_code_key" ON "Room"("buildingId", "code");
CREATE INDEX IF NOT EXISTS "Room_roomType_isActive_idx" ON "Room"("roomType", "isActive");

ALTER TABLE "ScheduleSlot" ADD COLUMN IF NOT EXISTS "roomId" TEXT;
CREATE INDEX IF NOT EXISTS "ScheduleSlot_roomId_idx" ON "ScheduleSlot"("roomId");
ALTER TABLE "ScheduleSlot" ADD CONSTRAINT "ScheduleSlot_roomId_fkey"
  FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "ExamSession" (
    "id" TEXT NOT NULL,
    "offeringId" TEXT NOT NULL,
    "roomId" TEXT,
    "examType" TEXT NOT NULL DEFAULT 'FINAL',
    "examDate" TIMESTAMP(3) NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExamSession_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ExamSession_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "CourseOffering"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ExamSession_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "Room"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ExamSession_valid_time" CHECK ("endTime" > "startTime")
);
CREATE INDEX IF NOT EXISTS "ExamSession_offeringId_idx" ON "ExamSession"("offeringId");
CREATE INDEX IF NOT EXISTS "ExamSession_roomId_examDate_idx" ON "ExamSession"("roomId", "examDate");
CREATE INDEX IF NOT EXISTS "ExamSession_examDate_idx" ON "ExamSession"("examDate");

CREATE TABLE IF NOT EXISTS "ExamInvigilator" (
    "id" TEXT NOT NULL,
    "examSessionId" TEXT NOT NULL,
    "instructorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExamInvigilator_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ExamInvigilator_examSessionId_fkey" FOREIGN KEY ("examSessionId") REFERENCES "ExamSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ExamInvigilator_instructorId_fkey" FOREIGN KEY ("instructorId") REFERENCES "InstructorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ExamInvigilator_examSessionId_instructorId_key" ON "ExamInvigilator"("examSessionId", "instructorId");
CREATE INDEX IF NOT EXISTS "ExamInvigilator_instructorId_idx" ON "ExamInvigilator"("instructorId");
