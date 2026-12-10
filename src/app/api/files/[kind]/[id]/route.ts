import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canAccessAsset, canAccessTicket, requireUserOrThrow } from "@/lib/auth/guards";
import { ApiError, handleApiError } from "@/lib/api";
import { readStoredFile, UploadError } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  try {
    const user = await requireUserOrThrow();
    const { kind, id } = await params;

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
