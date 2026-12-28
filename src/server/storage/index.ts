import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { getDb, schema } from "../db";
import { hmac, safeEqual, token } from "../crypto";

/**
 * Private file storage. Files are never public: they are served only through
 * short-lived HMAC-signed URLs issued AFTER an authorisation check.
 * - Default: local disk (.data/uploads; /tmp on serverless — ephemeral).
 * - Production: Supabase Storage private bucket (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).
 */
const ALLOWED: Record<string, number[][]> = {
  "image/jpeg": [[0xff, 0xd8, 0xff]],
  "image/png": [[0x89, 0x50, 0x4e, 0x47]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]],
  "application/pdf": [[0x25, 0x50, 0x44, 0x46]],
};
export const MAX_BYTES = 8 * 1024 * 1024;

const root = () =>
  process.env.UPLOAD_DIR ??
  (process.env.VERCEL
    ? "/tmp/auvira-uploads"
    : path.join(process.cwd(), ".data", "uploads"));
const supabase = () =>
  process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? {
        url: process.env.SUPABASE_URL,
        key: process.env.SUPABASE_SERVICE_ROLE_KEY,
        bucket: process.env.SUPABASE_BUCKET ?? "private",
      }
    : null;

export class UploadError extends Error {}

export async function validateFile(
  file: File,
  maxBytes = MAX_BYTES,
): Promise<Buffer> {
  if (!file || file.size === 0)
    throw new UploadError("Choose a file to upload.");
  if (file.size > maxBytes)
    throw new UploadError(
      `Files must be ${Math.round(maxBytes / 1048576)} MB or smaller.`,
    );
  const sigs = ALLOWED[file.type];
  if (!sigs) throw new UploadError("Upload a JPG, PNG, WebP or PDF file.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!sigs.some((sig) => sig.every((b, i) => buf[i] === b)))
    throw new UploadError("That file's contents do not match its type.");
  // Malware scanning hook: plug a scanner here when available (OPEN-QUESTIONS.md).
  return buf;
}

export async function saveUpload(
  file: File,
  owner: { type: string; id: string },
  uploadedBy: string,
  maxBytes = MAX_BYTES,
): Promise<string> {
  const buf = await validateFile(file, maxBytes);
  const key = `${owner.type}/${owner.id}/${token(12)}`;
  const sb = supabase();
  if (sb) {
    const r = await fetch(`${sb.url}/storage/v1/object/${sb.bucket}/${key}`, {
      signal: AbortSignal.timeout(15_000),
      method: "POST",
      headers: { Authorization: `Bearer ${sb.key}`, "Content-Type": file.type },
      body: new Uint8Array(buf),
    });
    if (!r.ok) throw new UploadError("Upload failed. Please try again.");
  } else {
    const p = path.join(root(), key);
    await mkdir(path.dirname(p), { recursive: true });
    await writeFile(p, buf);
  }
  const db = await getDb();
  const [a] = await db
    .insert(schema.attachments)
    .values({
      ownerType: owner.type,
      ownerId: owner.id,
      filename: file.name.slice(0, 120),
      mime: file.type,
      size: file.size,
      storageKey: key,
      uploadedBy,
    })
    .returning();
  return a.id;
}

export async function readUpload(storageKey: string): Promise<Buffer> {
  const sb = supabase();
  if (sb) {
    const r = await fetch(
      `${sb.url}/storage/v1/object/${sb.bucket}/${storageKey}`,
      {
        signal: AbortSignal.timeout(15_000),
        headers: { Authorization: `Bearer ${sb.key}` },
      },
    );
    if (!r.ok) throw new Error("not found");
    return Buffer.from(await r.arrayBuffer());
  }
  return readFile(path.join(root(), storageKey));
}

/** Signed URL valid for `ttlSec`. Call only after checking the viewer may see the file. */
export function signedUrl(attachmentId: string, ttlSec = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  return `/api/files/${attachmentId}?exp=${exp}&sig=${hmac(`${attachmentId}:${exp}`)}`;
}

export function verifySignature(
  attachmentId: string,
  exp: string,
  sig: string,
): boolean {
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(hmac(`${attachmentId}:${exp}`), sig);
}

export async function getAttachment(id: string) {
  const db = await getDb();
  const [a] = await db
    .select()
    .from(schema.attachments)
    .where(eq(schema.attachments.id, id));
  return a ?? null;
}
