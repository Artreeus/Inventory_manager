import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, metaFor, ok, parseJson } from "@/lib/api";
import { assetSchema } from "@/lib/validation";
import { generateAssetTag } from "@/lib/identifiers";
import { listAssets } from "@/server/services/assets";
import { resolveAssetLocation } from "@/server/services/asset-location";
import { toDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.ASSET_READ,
      PERMISSIONS.ASSET_READ_WING,
      PERMISSIONS.ASSET_READ_OWN,
    ]);
    const url = new URL(request.url);
    const data = await listAssets(user, {
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      condition: url.searchParams.get("condition") ?? undefined,
      categoryId: url.searchParams.get("categoryId") ?? undefined,
      wingId: url.searchParams.get("wingId") ?? undefined,
      departmentId: url.searchParams.get("departmentId") ?? undefined,
      roomId: url.searchParams.get("roomId") ?? undefined,
      employeeId: url.searchParams.get("employeeId") ?? undefined,
      manufacturer: url.searchParams.get("manufacturer") ?? undefined,
      supplier: url.searchParams.get("supplier") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
      sort: url.searchParams.get("sort") ?? undefined,
      dir: url.searchParams.get("dir") ?? undefined,
    });
    return ok(data.items, metaFor(data.total, data.page, data.pageSize));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_CREATE);
    const input = await parseJson(request, assetSchema);
    const category = await prisma.assetCategory.findUnique({ where: { id: input.categoryId } });
    if (!category || !category.isActive) {
      throw new ApiError(422, "INVALID_CATEGORY", "Select an active asset category.");
    }
    const location = await resolveAssetLocation(input);
    if (!location) throw new ApiError(422, "INVALID_LOCATION", "The selected location could not be resolved.");

    const asset = await prisma.$transaction(async (tx) => {
      const assetTag = await generateAssetTag(tx, category.prefix);
      const record = await tx.asset.create({
        data: {
          assetTag,
          name: input.name,
          categoryId: category.id,
          brand: input.brand,
          model: input.model,
          serialNumber: input.serialNumber,
          manufacturer: input.manufacturer,
          purchaseDate: toDate(input.purchaseDate),
          purchasePrice: input.purchasePrice ?? null,
          currency: input.currency,
          warrantyStart: toDate(input.warrantyStart),
          warrantyEnd: toDate(input.warrantyEnd),
          supplier: input.supplier,
          invoiceNumber: input.invoiceNumber,
          condition: input.condition,
          status: input.status,
          ...location,
          ipAddress: input.ipAddress,
          macAddress: input.macAddress,
          specifications: input.specifications ? { summary: input.specifications } : undefined,
          description: input.description,
          customFields: input.customFields as Prisma.InputJsonValue | undefined,
          createdById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_CREATED",
          entityType: "Asset",
          entityId: record.id,
          summary: `Registered asset ${record.assetTag} via API.`,
        },
      });
      return record;
    });

    return created(asset);
  } catch (error) {
    return handleApiError(error);
  }
}
