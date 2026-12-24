import { NextResponse, type NextRequest } from "next/server";
import { logActivity } from "@/lib/activity-log";
import { prisma } from "@/lib/prisma";
import { checkSharedRateLimit } from "@/lib/rate-limit";
import { getServerSession } from "@/lib/session";
import {
  ALLOWED_DOCUMENT_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  savePrivateObject,
} from "@/lib/storage/private-storage";

/**
 * Uploads a private student document or photo to non-public storage.
 * Allowed: ADMIN, REGISTRAR, or the owning STUDENT.
 */
export async function POST(request: NextRequest) {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const limit = await checkSharedRateLimit({
    key: `doc-upload:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many uploads. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const studentId = String(formData.get("studentId") ?? "").trim();
  const documentType = String(formData.get("documentType") ?? "SUPPORTING").trim().slice(0, 40);

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File is required." }, { status: 400 });
  }
  if (!studentId) {
    return NextResponse.json({ error: "studentId is required." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "File must be between 1 byte and 5 MB." },
      { status: 400 }
    );
  }
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Only PDF, JPEG, PNG, and WebP files are allowed." },
      { status: 400 }
    );
  }

  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    select: { id: true, userId: true },
  });
  if (!student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  const isPrivileged = user.role === "ADMIN" || user.role === "REGISTRAR";
  if (!isPrivileged && student.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ext = file.name.split(".").pop() ?? "bin";
  const buffer = Buffer.from(await file.arrayBuffer());
  const objectKey = await savePrivateObject({ buffer, extension: ext });

  const doc = await prisma.studentDocument.create({
    data: {
      studentId: student.id,
      uploadedById: user.id,
      documentType,
      originalName: file.name.slice(0, 180),
      mimeType: file.type,
      sizeBytes: file.size,
      objectKey,
    },
    select: { id: true, documentType: true, originalName: true, sizeBytes: true },
  });

  if (documentType === "PHOTO") {
    await prisma.studentProfile.update({
      where: { id: student.id },
      data: { photoObjectKey: objectKey },
    });
  }

  await logActivity({
    actorId: user.id,
    action: "DOCUMENT_UPLOADED",
    entityType: "StudentDocument",
    entityId: doc.id,
    metadata: { studentId: student.id, documentType, sizeBytes: doc.sizeBytes },
  });

  return NextResponse.json({ ok: true, document: doc }, { status: 201 });
}
