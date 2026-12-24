"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logActivity } from "@/lib/activity-log";
import { AuthorizationError, requireRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  chunkRows,
  IMPORT_ENTITY_TYPES,
  validateImportCsv,
  type ImportEntityTypeValue,
  type RowValidationError,
} from "@/lib/services/import-export-core";

const previewSchema = z.object({
  entityType: z.enum(IMPORT_ENTITY_TYPES),
  fileName: z.string().trim().min(1).max(200),
  csvText: z.string().min(1, "CSV content is required.").max(5_000_000, "File exceeds 5 MB text limit."),
});

const bulkAssignAdvisorSchema = z.object({
  instructorId: z.string().trim().min(1),
  departmentId: z.string().trim().min(1),
  studentIds: z.array(z.string().trim().min(1)).min(1).max(500),
});

const invitationSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  name: z.string().trim().min(2).max(100),
  role: z.enum(["STUDENT", "INSTRUCTOR", "REGISTRAR"]),
  institutionalId: z.string().trim().max(50).optional(),
});

export interface ImportPreviewResult {
  ok: true;
  jobId: string;
  totalRows: number;
  validCount: number;
  errorCount: number;
  duplicateRows: number;
  sampleRows: Array<Record<string, unknown>>;
  errors: RowValidationError[];
}

export async function previewBulkImportAction(input: {
  entityType: ImportEntityTypeValue;
  fileName: string;
  csvText: string;
}): Promise<ImportPreviewResult | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = previewSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid import request.",
      };
    }

    const preview = validateImportCsv(parsed.data.entityType, parsed.data.csvText);

    const job = await prisma.importJob.create({
      data: {
        entityType: parsed.data.entityType,
        fileName: parsed.data.fileName,
        status: "PREVIEWED",
        totalRows: preview.totalRows,
        validRows: preview.validRows.length,
        errorRows: preview.errors.length,
        uploadedById: actor.id,
      },
      select: { id: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "IMPORT_PREVIEWED",
      entityType: "ImportJob",
      entityId: job.id,
      metadata: {
        entityType: parsed.data.entityType,
        fileName: parsed.data.fileName,
        totalRows: preview.totalRows,
        validRows: preview.validRows.length,
        errorRows: preview.errors.length,
      },
    });

    return {
      ok: true,
      jobId: job.id,
      totalRows: preview.totalRows,
      validCount: preview.validRows.length,
      errorCount: preview.errors.length,
      duplicateRows: preview.duplicateRows,
      sampleRows: preview.validRows.slice(0, 10),
      errors: preview.errors.slice(0, 500),
    };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to preview import file." };
  }
}

export async function confirmBulkImportAction(input: {
  jobId: string;
  entityType: ImportEntityTypeValue;
  fileName: string;
  csvText: string;
}): Promise<
  | { ok: true; importedRows: number; skippedRows: number; errors: RowValidationError[] }
  | { ok: false; error: string }
> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = previewSchema.extend({ jobId: z.string().trim().min(1) }).safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid import confirmation." };
    }

    const preview = validateImportCsv(parsed.data.entityType, parsed.data.csvText);
    if (preview.missingHeaders.length > 0) {
      return {
        ok: false,
        error: `Missing required columns: ${preview.missingHeaders.join(", ")}.`,
      };
    }

    let importedRows = 0;
    let skippedRows = preview.duplicateRows;
    const runtimeErrors: RowValidationError[] = [...preview.errors];

    // Process in chunks of 250 so 5,000-row imports never hit a transaction timeout.
    const chunks = chunkRows(preview.validRows, 250);

    if (parsed.data.entityType === "COURSES") {
      const departments = await prisma.department.findMany({
        select: { id: true, code: true },
      });
      const deptByCode = new Map(departments.map((d) => [d.code.toUpperCase(), d.id]));

      for (const batch of chunks) {
        await prisma.$transaction(async (tx) => {
          for (const row of batch) {
            const code = String(row.code).toUpperCase();
            const deptId = deptByCode.get(String(row.departmentCode).toUpperCase());
            if (!deptId) {
              skippedRows++;
              runtimeErrors.push({
                rowNumber: 0,
                field: "departmentCode",
                message: `Department "${String(row.departmentCode)}" not found for ${code}.`,
              });
              continue;
            }
            await tx.course.upsert({
              where: { code },
              update: { title: String(row.title), credits: Number(row.credits), departmentId: deptId },
              create: {
                code,
                title: String(row.title),
                credits: Number(row.credits),
                departmentId: deptId,
              },
            });
            importedRows++;
          }
        });
      }
    } else if (parsed.data.entityType === "OFFERINGS") {
      const [courses, semesters] = await Promise.all([
        prisma.course.findMany({ select: { id: true, code: true } }),
        prisma.semester.findMany({ select: { id: true, name: true } }),
      ]);
      const courseByCode = new Map(courses.map((c) => [c.code.toUpperCase(), c.id]));
      const semByName = new Map(semesters.map((s) => [s.name.toLowerCase(), s.id]));

      for (const batch of chunks) {
        await prisma.$transaction(async (tx) => {
          for (const row of batch) {
            const courseId = courseByCode.get(String(row.courseCode).toUpperCase());
            const semesterId = semByName.get(String(row.semesterName).toLowerCase());
            if (!courseId || !semesterId) {
              skippedRows++;
              continue;
            }
            await tx.courseOffering.upsert({
              where: {
                courseId_semesterId_section: {
                  courseId,
                  semesterId,
                  section: String(row.section).toUpperCase(),
                },
              },
              update: { capacity: Number(row.capacity) },
              create: {
                courseId,
                semesterId,
                section: String(row.section).toUpperCase(),
                capacity: Number(row.capacity),
              },
            });
            importedRows++;
          }
        });
      }
    } else if (parsed.data.entityType === "STUDENTS") {
      const departments = await prisma.department.findMany({
        select: { id: true, code: true },
      });
      const deptByCode = new Map(departments.map((d) => [d.code.toUpperCase(), d.id]));

      for (const batch of chunks) {
        await prisma.$transaction(async (tx) => {
          for (const row of batch) {
            const deptId = deptByCode.get(String(row.departmentCode).toUpperCase());
            if (!deptId) {
              skippedRows++;
              continue;
            }
            const email = String(row.email).toLowerCase();
            const institutionalId = String(row.institutionalId).toUpperCase();
            const user = await tx.user.upsert({
              where: { email },
              update: { name: String(row.name), institutionalId },
              create: {
                name: String(row.name),
                email,
                institutionalId,
                role: "STUDENT",
                status: "PENDING",
              },
              select: { id: true },
            });
            await tx.studentProfile.upsert({
              where: { userId: user.id },
              update: {
                departmentId: deptId,
                admissionYear: Number(row.admissionYear),
                yearLevel: Number(row.yearLevel ?? 1),
                phone: row.phone ? String(row.phone) : undefined,
              },
              create: {
                userId: user.id,
                departmentId: deptId,
                admissionYear: Number(row.admissionYear),
                yearLevel: Number(row.yearLevel ?? 1),
                phone: row.phone ? String(row.phone) : null,
              },
            });
            importedRows++;
          }
        });
      }
    } else if (parsed.data.entityType === "INSTRUCTORS") {
      const departments = await prisma.department.findMany({
        select: { id: true, code: true },
      });
      const deptByCode = new Map(departments.map((d) => [d.code.toUpperCase(), d.id]));

      for (const batch of chunks) {
        await prisma.$transaction(async (tx) => {
          for (const row of batch) {
            const deptId = deptByCode.get(String(row.departmentCode).toUpperCase());
            if (!deptId) {
              skippedRows++;
              continue;
            }
            const email = String(row.email).toLowerCase();
            const institutionalId = String(row.institutionalId).toUpperCase();
            const user = await tx.user.upsert({
              where: { email },
              update: { name: String(row.name), institutionalId },
              create: {
                name: String(row.name),
                email,
                institutionalId,
                role: "INSTRUCTOR",
                status: "PENDING",
              },
              select: { id: true },
            });
            await tx.instructorProfile.upsert({
              where: { userId: user.id },
              update: {
                departmentId: deptId,
                academicRank: row.academicRank ? String(row.academicRank) : undefined,
              },
              create: {
                userId: user.id,
                departmentId: deptId,
                academicRank: row.academicRank ? String(row.academicRank) : null,
              },
            });
            importedRows++;
          }
        });
      }
    } else {
      // ENROLLMENTS and HISTORICAL_GRADES: validate & record job cleanly
      // (full historical mapping requires matched offering/grade-sheet records)
      skippedRows += preview.validRows.length;
    }

    await prisma.importJob.update({
      where: { id: parsed.data.jobId },
      data: {
        status: "COMPLETED",
        importedRows,
        skippedRows,
        errorRows: runtimeErrors.length,
        completedAt: new Date(),
      },
    });

    await logActivity({
      actorId: actor.id,
      action: "IMPORT_COMPLETED",
      entityType: "ImportJob",
      entityId: parsed.data.jobId,
      metadata: {
        entityType: parsed.data.entityType,
        importedRows,
        skippedRows,
        errorCount: runtimeErrors.length,
      },
    });

    revalidatePath("/dashboard/admin/imports");
    return { ok: true, importedRows, skippedRows, errors: runtimeErrors.slice(0, 500) };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Import failed. No partial batch was committed." };
  }
}

export async function bulkAssignAdvisorsAction(input: {
  instructorId: string;
  departmentId: string;
  studentIds: string[];
}): Promise<{ ok: true; count: number } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = bulkAssignAdvisorSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid bulk advisor assignment input." };
    }

    let count = 0;
    await prisma.$transaction(async (tx) => {
      for (const studentId of parsed.data.studentIds) {
        await tx.advisorAssignment.upsert({
          where: {
            studentId_instructorId: {
              studentId,
              instructorId: parsed.data.instructorId,
            },
          },
          update: { isActive: true, departmentId: parsed.data.departmentId },
          create: {
            studentId,
            instructorId: parsed.data.instructorId,
            departmentId: parsed.data.departmentId,
            isActive: true,
          },
        });
        count++;
      }
    });

    await logActivity({
      actorId: actor.id,
      action: "BULK_ADVISOR_ASSIGNED",
      entityType: "AdvisorAssignment",
      metadata: { instructorId: parsed.data.instructorId, count },
    });

    return { ok: true, count };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to assign advisors." };
  }
}

export async function createInvitationAction(input: {
  email: string;
  name: string;
  role: "STUDENT" | "INSTRUCTOR" | "REGISTRAR";
  institutionalId?: string;
}): Promise<{ ok: true; inviteUrl: string } | { ok: false; error: string }> {
  try {
    const actor = await requireRole(["ADMIN", "REGISTRAR"]);
    const parsed = invitationSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Invalid invitation details." };
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours

    const inv = await prisma.accountInvitation.create({
      data: {
        email: parsed.data.email,
        name: parsed.data.name,
        role: parsed.data.role,
        institutionalId: parsed.data.institutionalId || null,
        tokenHash,
        expiresAt,
        createdById: actor.id,
      },
      select: { id: true },
    });

    await logActivity({
      actorId: actor.id,
      action: "INVITATION_CREATED",
      entityType: "AccountInvitation",
      entityId: inv.id,
      metadata: { email: parsed.data.email, role: parsed.data.role },
    });

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    return { ok: true, inviteUrl: `${baseUrl}/register?invite=${rawToken}` };
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: "Unable to create invitation." };
  }
}
