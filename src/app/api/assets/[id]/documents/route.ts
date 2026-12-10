import { prisma } from "@/lib/prisma";
import { canAccessAsset, requireUserOrThrow, assertPermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, ok, parseMultipart } from "@/lib/api";
import { deleteStoredFile, maxUploadBytes, saveUpload, UploadError } from "@/lib/storage";
import { UPLOAD_FORM_OVERHEAD } from "@/lib/upload-limits";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUserOrThrow();
    const { id } = await params;
    if (!(await canAccessAsset(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Asset not found or outside your access scope.");
    }
    const docs = await prisma.assetDocument.findMany({
      where: { assetId: id },
      orderBy: { createdAt: "desc" },
      include: { uploadedBy: { select: { id: true, name: true } } },
    });
    return ok(docs);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireUserOrThrow();
    assertPermission(user, [PERMISSIONS.ASSET_UPDATE, PERMISSIONS.ASSET_MAINTENANCE_MANAGE]);
    const { id } = await params;
    if (!(await canAccessAsset(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Asset not found or outside your access scope.");
    }

    const maxBytes = await maxUploadBytes();
    const formData = await parseMultipart(request, maxBytes + UPLOAD_FORM_OVERHEAD);
    const file = formData.get("file");
    const docType = String(formData.get("type") ?? "OTHER").slice(0, 40) || "OTHER";
    if (!(file instanceof File)) {
      throw new ApiError(400, "MISSING_FILE", "Attach a valid file.");
    }

    let stored;
    try {
      stored = await saveUpload(file, maxBytes);
    } catch (err) {
      if (err instanceof UploadError) throw new ApiError(422, "INVALID_FILE", err.message);
      throw err;
    }

    const doc = await prisma.$transaction(async (tx) => {
      const record = await tx.assetDocument.create({
        data: {
          assetId: id,
          name: stored.name,
          type: docType,
          storageKey: stored.storageKey,
          mimeType: stored.mimeType,
          size: stored.size,
          uploadedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_DOCUMENT_UPLOADED",
          entityType: "Asset",
          entityId: id,
          summary: `Uploaded document ${stored.name} (${stored.size} bytes).`,
        },
      });
      return record;
    }).catch(async (error) => {
      await deleteStoredFile(stored.storageKey);
      throw error;
    });

    return created(doc);
  } catch (error) {
    return handleApiError(error);
  }
}
