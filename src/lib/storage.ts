import { randomBytes } from "node:crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { deploymentUploadLimitMb, MEBIBYTE } from "@/lib/upload-limits";

const UPLOAD_DIR = path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_LOCAL_DIR || (process.env.VERCEL ? "/tmp/ictams-uploads" : "./storage/uploads"));
const MAX_BYTES = deploymentUploadLimitMb() * MEBIBYTE;

const ALLOWED = new Map<string, { ext: string; magic?: number[] }>([
  ["image/png", { ext: ".png", magic: [0x89, 0x50, 0x4e, 0x47] }],
  ["image/jpeg", { ext: ".jpg", magic: [0xff, 0xd8, 0xff] }],
  ["image/webp", { ext: ".webp", magic: [0x52, 0x49, 0x46, 0x46] }],
  ["image/gif", { ext: ".gif", magic: [0x47, 0x49, 0x46, 0x38] }],
  ["application/pdf", { ext: ".pdf", magic: [0x25, 0x50, 0x44, 0x46] }],
  ["text/plain", { ext: ".txt" }],
  ["text/csv", { ext: ".csv" }],
]);

// Office OOXML files are ZIP containers; accept only when extension matches.
const OFFICE = new Map<string, string>([
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx"],
  ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ".xlsx"],
  ["application/vnd.openxmlformats-officedocument.presentationml.presentation", ".pptx"],
]);

export class UploadError extends Error {}

export type StoredFile = {
  storageKey: string;
  name: string;
  mimeType: string;
  size: number;
};

export async function maxUploadBytes(): Promise<number> {
  const setting = await prisma.systemSetting.findUnique({ where: { key: "upload_limits" } });
  const value = setting?.value;
  const mb = value && typeof value === "object" && !Array.isArray(value) ? value.maxUploadMb : null;
  return typeof mb === "number" && Number.isInteger(mb) && mb > 0
    ? Math.min(mb * MEBIBYTE, MAX_BYTES)
    : MAX_BYTES;
}

export async function saveUpload(file: File, maxBytes = MAX_BYTES): Promise<StoredFile> {
  if (!file || typeof file.arrayBuffer !== "function") throw new UploadError("No file provided.");
  if (file.size <= 0) throw new UploadError("The uploaded file is empty.");
  if (file.size > maxBytes) throw new UploadError(`File exceeds the ${maxBytes / MEBIBYTE} MB limit.`);

  const declared = file.type || "application/octet-stream";
  const allow = ALLOWED.get(declared);
  const officeExt = OFFICE.get(declared);
  if (!allow && !officeExt) {
    throw new UploadError("Unsupported file type. Allowed: PNG, JPEG, WEBP, GIF, PDF, TXT, CSV, DOCX, XLSX, PPTX.");
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (allow?.magic) {
    const magic = allow.magic;
    if (!magic.every((byte, index) => buffer[index] === byte)) {
      throw new UploadError("File content does not match its declared type.");
    }
  }
  if (officeExt && buffer.subarray(0, 2).toString("ascii") !== "PK") {
    throw new UploadError("File content does not match its declared type.");
  }

  const original = path.basename(file.name || "attachment").replace(/[^\w.\-\s()]/g, "_").slice(0, 120);
  const ext = allow?.ext ?? officeExt!;
  const storageKey = `${randomBytes(20).toString("hex")}${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(/* turbopackIgnore: true */ resolveStoragePath(storageKey), buffer, { mode: 0o600, flag: "wx" });
  return { storageKey, name: original, mimeType: declared, size: buffer.length };
}

export function resolveStoragePath(storageKey: string): string {
  if (!/^[a-f0-9]{40}\.[a-z0-9]{2,5}$/i.test(storageKey)) {
    throw new UploadError("Invalid storage key.");
  }
  const resolved = path.resolve(UPLOAD_DIR, storageKey);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) throw new UploadError("Invalid storage path.");
  return resolved;
}

export async function readStoredFile(storageKey: string): Promise<Buffer> {
  const filePath = resolveStoragePath(storageKey);
  return readFile(/* turbopackIgnore: true */ filePath);
}

export async function storedFileExists(storageKey: string): Promise<boolean> {
  try {
    const info = await stat(/* turbopackIgnore: true */ resolveStoragePath(storageKey));
    return info.isFile();
  } catch {
    return false;
  }
}

export async function deleteStoredFile(storageKey: string): Promise<void> {
  try {
    await unlink(resolveStoragePath(storageKey));
  } catch {
    // Already removed — no action required.
  }
}
