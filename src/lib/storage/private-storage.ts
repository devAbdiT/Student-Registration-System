import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Private file storage kept strictly OUTSIDE `public/` so uploaded student
 * documents and photos are never publicly readable by URL guessing.
 *
 * Replace `savePrivateObject` / `readPrivateObject` with S3/R2 SDK calls in
 * multi-instance cloud hosting while keeping the exact same interface.
 */

const PRIVATE_ROOT = path.resolve(
  process.env.PRIVATE_STORAGE_DIR?.trim() || path.join(process.cwd(), "storage", "private")
);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function resolveSafePath(objectKey: string): string {
  const safeKey = objectKey.replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safeKey || safeKey !== objectKey || safeKey.includes("..")) {
    throw new Error("Invalid storage object key.");
  }
  const fullPath = path.resolve(PRIVATE_ROOT, safeKey);
  if (!fullPath.startsWith(PRIVATE_ROOT + path.sep)) {
    throw new Error("Storage path traversal blocked.");
  }
  return fullPath;
}

export async function savePrivateObject(params: {
  buffer: Buffer;
  extension: string;
}): Promise<string> {
  await fs.mkdir(PRIVATE_ROOT, { recursive: true });
  const ext = params.extension.replace(/[^a-zA-Z0-9]/g, "").toLowerCase().slice(0, 8) || "bin";
  const objectKey = `${crypto.randomUUID()}.${ext}`;
  const fullPath = resolveSafePath(objectKey);
  await fs.writeFile(fullPath, params.buffer);
  return objectKey;
}

export async function readPrivateObject(objectKey: string): Promise<Buffer> {
  const fullPath = resolveSafePath(objectKey);
  return fs.readFile(fullPath);
}
