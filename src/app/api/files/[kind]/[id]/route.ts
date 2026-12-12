import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canAccessAsset, canAccessTicket, requireUserOrThrow } from "@/lib/auth/guards";
import { ApiError, handleApiError } from "@/lib/api";
import { readStoredFile, UploadError } from "@/lib/storage";
import { decodeAssetImageDataUrl } from "@/lib/asset-image";

export const dynamic = "force-dynamic";

const EXT_TO_MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  try {
    const user = await requireUserOrThrow();
    const { kind, id } = await params;

    if (kind === "asset-image") {
      if (!(await canAccessAsset(user, id))) {
        throw new ApiError(404, "NOT_FOUND", "Asset image not found or outside your access scope.");
      }
      const asset = await prisma.asset.findUnique({
        where: { id },
        select: { assetTag: true, imageKey: true },
      });
      if (!asset?.imageKey) {
        throw new ApiError(404, "NOT_FOUND", "Asset has no uploaded image.");
      }

      const decoded = decodeAssetImageDataUrl(asset.imageKey);
      if (decoded) {
        return new NextResponse(new Uint8Array(decoded.bytes), {
          status: 200,
          headers: {
            "Content-Type": decoded.mimeType,
            "Content-Disposition": `inline; filename="${asset.assetTag.replace(/["\r\n]/g, "_")}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, max-age=3600",
          },
        });
      }

      let bytes: Buffer;
      try {
        bytes = await readStoredFile(asset.imageKey);
      } catch (err) {
        if (err instanceof UploadError) throw new ApiError(404, "NOT_FOUND", "Stored asset image could not be located.");
        throw new ApiError(404, "NOT_FOUND", "Stored asset image is unavailable.");
      }
      const extMatch = /\.[a-z0-9]{2,5}$/i.exec(asset.imageKey);
      const mimeType = (extMatch && EXT_TO_MIME[extMatch[0].toLowerCase()]) || "application/octet-stream";
      return new NextResponse(new Uint8Array(bytes), {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Content-Disposition": `inline; filename="${asset.assetTag.replace(/["\r\n]/g, "_")}"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, max-age=3600",
        },
      });
    }

    let fileRecord: { name: string; storageKey: string; mimeType: string } | null = null;
    if (kind === "asset-doc") {
      const doc = await prisma.assetDocument.findUnique({ where: { id } });
      if (!doc || !(await canAccessAsset(user, doc.assetId))) {
        throw new ApiError(404, "NOT_FOUND", "Document not found or outside your access scope.");
      }
      fileRecord = doc;
    } else if (kind === "ticket-attachment") {
      const att = await prisma.ticketAttachment.findUnique({ where: { id } });
      if (!att || !(await canAccessTicket(user, att.ticketId))) {
        throw new ApiError(404, "NOT_FOUND", "Attachment not found or outside your access scope.");
      }
      fileRecord = att;
    } else {
      throw new ApiError(400, "INVALID_KIND", "Unsupported file type.");
    }

    let bytes: Buffer;
    try {
      bytes = await readStoredFile(fileRecord.storageKey);
    } catch (err) {
      if (err instanceof UploadError) throw new ApiError(404, "NOT_FOUND", "Stored file could not be located.");
      throw new ApiError(404, "NOT_FOUND", "Stored file is unavailable.");
    }

    const safeFilename = fileRecord.name.replace(/["\r\n]/g, "_");
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": fileRecord.mimeType,
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
