"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  detectScheduleClashes,
  detectStudentExamClashes,
} from "@/lib/services/timetable-core";

const buildingSchema = z.object({
  code: z.string().trim().min(2).max(20).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  campus: z.string().trim().min(2).max(120).default("JIT Main Campus"),
});

const roomSchema = z.object({
  buildingId: z.string().trim().min(1),
  code: z.string().trim().min(1).max(20).transform((v) => v.toUpperCase()),
  name: z.string().trim().min(1).max(120),
  capacity: z.coerce.number().int().min(1).max(2000),
  roomType: z.enum(["LECTURE_HALL", "LAB", "SEMINAR", "EXAM_HALL", "AUDITORIUM"]),
});

const examSessionSchema = z
  .object({
    offeringId: z.string().trim().min(1),
    roomId: z.string().trim().optional(),
    examType: z.enum(["MIDTERM", "FINAL", "MAKEUP"]).default("FINAL"),
    examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format."),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
    notes: z.string().trim().max(300).optional(),
  })
  .refine((d) => d.endTime > d.startTime, {
    path: ["endTime"],
    message: "End time must be after start time.",
  });

export async function createBuildingAction(input: {
  code: string;
  name: string;
  campus?: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = buildingSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid building." };
    }

    const building = await prisma.building.create({
      data: parsed.data,
      select: { id: true, code: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "BUILDING_CREATED",
      entityType: "Building",
      entityId: building.id,
      metadata: { code: building.code },
    });

    revalidatePath("/dashboard/admin/rooms-exams");
    return { ok: true, message: `Created building ${building.code}.` };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to create building (code may already exist)." };
  }
}

export async function createRoomAction(input: {
  buildingId: string;
  code: string;
  name: string;
  capacity: number;
  roomType: "LECTURE_HALL" | "LAB" | "SEMINAR" | "EXAM_HALL" | "AUDITORIUM";
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = roomSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid room." };
    }

    const room = await prisma.room.create({
      data: parsed.data,
      select: { id: true, code: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "ROOM_CREATED",
      entityType: "Room",
      entityId: room.id,
      metadata: { code: room.code, capacity: parsed.data.capacity },
    });

    revalidatePath("/dashboard/admin/rooms-exams");
    return { ok: true, message: `Created room ${room.code}.` };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to create room (code may already exist in building)." };
  }
}

export async function createExamSessionAction(input: {
  offeringId: string;
  roomId?: string;
  examType?: "MIDTERM" | "FINAL" | "MAKEUP";
  examDate: string;
  startTime: string;
  endTime: string;
  notes?: string;
}): Promise<
  { ok: true; message: string; warnings: string[] } | { ok: false; error: string }
> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = examSessionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid exam session." };
    }

    const examDateObj = new Date(`${parsed.data.examDate}T00:00:00Z`);
    const [existingExams, enrolledStudents] = await Promise.all([
      prisma.examSession.findMany({
        where: { examDate: examDateObj },
        select: {
          id: true,
          roomId: true,
          startTime: true,
          endTime: true,
          offering: {
            select: {
              section: true,
              course: { select: { code: true } },
              registrations: {
                where: { status: "REGISTERED" },
                select: { studentId: true },
              },
            },
          },
        },
      }),
      prisma.registration.findMany({
        where: { offeringId: parsed.data.offeringId, status: "REGISTERED" },
        select: { studentId: true },
      }),
    ]);

    const roomClashes = detectScheduleClashes(
      {
        id: "new",
        label: "New Exam",
        dayOrDate: parsed.data.examDate,
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        roomKey: parsed.data.roomId || null,
      },
      existingExams.map((e) => ({
        id: e.id,
        label: `${e.offering.course.code} Sec ${e.offering.section}`,
        dayOrDate: parsed.data.examDate,
        startTime: e.startTime,
        endTime: e.endTime,
        roomKey: e.roomId,
      }))
    );

    const studentClashes = detectStudentExamClashes({
      candidateDate: parsed.data.examDate,
      candidateStart: parsed.data.startTime,
      candidateEnd: parsed.data.endTime,
      candidateStudentIds: enrolledStudents.map((r) => r.studentId),
      existingExams: existingExams.map((e) => ({
        label: `${e.offering.course.code} Sec ${e.offering.section}`,
        examDate: parsed.data.examDate,
        startTime: e.startTime,
        endTime: e.endTime,
        studentIds: e.offering.registrations.map((r) => r.studentId),
      })),
    });

    const warnings = [...roomClashes, ...studentClashes].map((c) => c.message);

    const session = await prisma.examSession.create({
      data: {
        offeringId: parsed.data.offeringId,
        roomId: parsed.data.roomId || null,
        examType: parsed.data.examType,
        examDate: examDateObj,
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        notes: parsed.data.notes || null,
      },
      select: { id: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "EXAM_SESSION_CREATED",
      entityType: "ExamSession",
      entityId: session.id,
      metadata: {
        offeringId: parsed.data.offeringId,
        examDate: parsed.data.examDate,
        warningCount: warnings.length,
      },
    });

    revalidatePath("/dashboard/admin/rooms-exams");
    revalidatePath("/dashboard/student/timetable");
    return { ok: true, message: "Exam session scheduled.", warnings };
  } catch (error) {
    if (error instanceof AuthorizationError) return { ok: false, error: error.message };
    return { ok: false, error: "Unable to schedule exam session." };
  }
}
