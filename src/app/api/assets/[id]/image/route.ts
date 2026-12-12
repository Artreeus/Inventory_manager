import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { assertPermission, canAccessAsset, requireUserOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, handleApiError, ok, parseMultipart } from "@/lib/api";
import { assetImageUrl, encodeAssetImageFile, MAX_ASSET_IMAGE_BYTES } from "@/lib/asset-image";
import { UploadError } from "@/lib/storage";
import { UPLOAD_FORM_OVERHEAD } from "@/lib/upload-limits";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireUserOrThrow();
    assertPermission(user, PERMISSIONS.ASSET_UPDATE);
    const { id } = await params;
    if (!(await canAccessAsset(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Asset not found or outside your access scope.");
    }

    const formData = await parseMultipart(request, MAX_ASSET_IMAGE_BYTES + UPLOAD_FORM_OVERHEAD);
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ApiError(400, "MISSING_FILE", "Select a valid image file.");
    }

    let encoded: string;
    try {
      encoded = await encodeAssetImageFile(file);
    } catch (err) {
      if (err instanceof UploadError) throw new ApiError(422, "INVALID_FILE", err.message);
      throw err;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.asset.update({
        where: { id },
        data: { imageKey: encoded, updatedById: user.id },
        select: { id: true, assetTag: true, updatedAt: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_IMAGE_UPDATED",
          entityType: "Asset",
          entityId: id,
          summary: `Updated primary image for asset ${record.assetTag}.`,
        },
      });
      return record;
    });

    revalidatePath("/assets");
    revalidatePath(`/assets/${id}`);

    return ok({ imageUrl: assetImageUrl(updated.id, updated.updatedAt) });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireUserOrThrow();
    assertPermission(user, PERMISSIONS.ASSET_UPDATE);
    const { id } = await params;
    if (!(await canAccessAsset(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Asset not found or outside your access scope.");
    }

    await prisma.$transaction(async (tx) => {
      const record = await tx.asset.update({
        where: { id },
        data: { imageKey: null, updatedById: user.id },
        select: { assetTag: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_IMAGE_REMOVED",
          entityType: "Asset",
          entityId: id,
          summary: `Removed primary image for asset ${record.assetTag}.`,
        },
      });
    });

    revalidatePath("/assets");
    revalidatePath(`/assets/${id}`);

    return ok({ removed: true });
  } catch (error) {
    return handleApiError(error);
  }
}
