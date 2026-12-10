import { prisma } from "@/lib/prisma";
import { assetScopeWhere, requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, handleApiError, ok, parseJson } from "@/lib/api";
import { assetSchema } from "@/lib/validation";
import { getAsset } from "@/server/services/assets";
import { toDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.ASSET_READ,
      PERMISSIONS.ASSET_READ_WING,
      PERMISSIONS.ASSET_READ_OWN,
    ]);
    const { id } = await params;
    const asset = await getAsset(user, id);
    if (!asset) throw new ApiError(404, "NOT_FOUND", "Asset not found or outside your access scope.");
    return ok(asset);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_UPDATE);
    const { id } = await params;
    const existing = await prisma.asset.findFirst({ where: { AND: [{ id }, assetScopeWhere(user)] } });
    if (!existing) throw new ApiError(404, "NOT_FOUND", "Asset not found or outside your access scope.");

    const input = await parseJson(request, assetSchema.partial());
    const updated = await prisma.$transaction(async (tx) => {
      const record = await tx.asset.update({
        where: { id },
        data: {
          name: input.name ?? existing.name,
          brand: input.brand ?? existing.brand,
          model: input.model ?? existing.model,
          serialNumber: input.serialNumber ?? existing.serialNumber,
          manufacturer: input.manufacturer ?? existing.manufacturer,
          purchaseDate: input.purchaseDate ? toDate(input.purchaseDate) : existing.purchaseDate,
          purchasePrice: input.purchasePrice ?? existing.purchasePrice,
          warrantyStart: input.warrantyStart ? toDate(input.warrantyStart) : existing.warrantyStart,
          warrantyEnd: input.warrantyEnd ? toDate(input.warrantyEnd) : existing.warrantyEnd,
          supplier: input.supplier ?? existing.supplier,
          invoiceNumber: input.invoiceNumber ?? existing.invoiceNumber,
          condition: input.condition ?? existing.condition,
          ipAddress: input.ipAddress ?? existing.ipAddress,
          macAddress: input.macAddress ?? existing.macAddress,
          description: input.description ?? existing.description,
          updatedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_UPDATED",
          entityType: "Asset",
          entityId: id,
          summary: `Updated asset ${existing.assetTag} via API.`,
        },
      });
      return record;
    });
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
