import { UploadError } from "@/lib/storage";

/** Max asset photo size stored in database (2 MiB). */
export const MAX_ASSET_IMAGE_BYTES = 2 * 1024 * 1024;

const IMAGE_TYPES = new Map<string, { ext: string; magic: number[] }>([
  ["image/png", { ext: ".png", magic: [0x89, 0x50, 0x4e, 0x47] }],
  ["image/jpeg", { ext: ".jpg", magic: [0xff, 0xd8, 0xff] }],
  ["image/webp", { ext: ".webp", magic: [0x52, 0x49, 0x46, 0x46] }],
  ["image/gif", { ext: ".gif", magic: [0x47, 0x49, 0x46, 0x38] }],
]);

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

function verifyImageMagic(mimeType: string, buffer: Buffer): void {
  const spec = IMAGE_TYPES.get(mimeType);
  if (!spec) {
    throw new UploadError("Unsupported image type. Allowed: PNG, JPEG, WEBP, GIF.");
  }
  if (buffer.length < spec.magic.length || !spec.magic.every((byte, i) => buffer[i] === byte)) {
    throw new UploadError("Image content does not match its declared type.");
  }
  if (mimeType === "image/webp") {
    // RIFF....WEBP
    if (buffer.length < 12 || buffer.subarray(8, 12).toString("ascii") !== "WEBP") {
      throw new UploadError("Image content does not match WebP format.");
    }
  }
}

/**
 * Validates an uploaded File and encodes it as a compact, DB-portable data URL
 * so images persist across both local and serverless (Vercel) environments.
 */
export async function encodeAssetImageFile(file: File): Promise<string> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new UploadError("No image file provided.");
  }
  if (file.size <= 0) {
    throw new UploadError("The uploaded image file is empty.");
  }
  if (file.size > MAX_ASSET_IMAGE_BYTES) {
    throw new UploadError("Image exceeds the 2 MB limit.");
  }
  const mimeType = file.type || "";
  if (!IMAGE_TYPES.has(mimeType)) {
    throw new UploadError("Unsupported image type. Allowed: PNG, JPEG, WEBP, GIF.");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.length > MAX_ASSET_IMAGE_BYTES) {
    throw new UploadError("Image exceeds the 2 MB limit.");
  }
  verifyImageMagic(mimeType, buffer);
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

/**
 * Validates a data URL string (e.g. submitted from a form) and ensures magic bytes
 * and byte length are safe.
 */
export function validateAssetImageDataUrl(dataUrl: string): string {
  const trimmed = dataUrl.trim();
  const match = DATA_URL_RE.exec(trimmed);
  if (!match) {
    throw new UploadError("Invalid image format. Allowed: PNG, JPEG, WEBP, GIF.");
  }
  const [, mimeType, base64] = match;
  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0) {
    throw new UploadError("The uploaded image is empty.");
  }
  if (buffer.length > MAX_ASSET_IMAGE_BYTES) {
    throw new UploadError("Image exceeds the 2 MB limit.");
  }
  verifyImageMagic(mimeType, buffer);
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

/**
 * Decodes a stored data URL from Asset.imageKey into raw bytes and MIME type.
 * Returns null if the stored key is not a data URL (e.g. a legacy disk storageKey).
 */
export function decodeAssetImageDataUrl(imageKey: string): { mimeType: string; bytes: Buffer } | null {
  const match = DATA_URL_RE.exec(imageKey);
  if (!match) return null;
  const [, mimeType, base64] = match;
  return { mimeType, bytes: Buffer.from(base64, "base64") };
}

/** Builds the authenticated inline image URL for an asset with cache-busting version. */
export function assetImageUrl(assetId: string, updatedAt: Date | string | number): string {
  const version = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
  return `/api/files/asset-image/${assetId}?v=${Number.isFinite(version) ? version : 1}`;
}

export { defaultAssetImagePath } from "@/lib/client-image";
