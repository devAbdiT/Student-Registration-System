import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";
import { readPrivateObject } from "@/lib/storage/private-storage";

/**
 * Streams a private student document only to ADMIN, REGISTRAR, or the owning STUDENT.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ documentId: string }> }
) {
  const user = await getServerSession();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { documentId } = await context.params;
  const doc = await prisma.studentDocument.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      objectKey: true,
      originalName: true,
      mimeType: true,
      student: { select: { userId: true } },
    },
  });

  if (!doc) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isPrivileged = user.role === "ADMIN" || user.role === "REGISTRAR";
  if (!isPrivileged && doc.student.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const buffer = await readPrivateObject(doc.objectKey);
  const safeName = doc.originalName.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
