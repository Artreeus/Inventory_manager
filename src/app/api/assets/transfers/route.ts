import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assetScopeWhere, requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, metaFor, ok, parseJson } from "@/lib/api";
import { assetTransferSchema } from "@/lib/validation";
import { listTransfers } from "@/server/services/assets";
import { resolveTransferDestination } from "@/server/services/asset-location";

export const dynamic = "force-dynamic";

const transferApiSchema = assetTransferSchema.extend({ assetId: z.string().min(1) });

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.ASSET_TRANSFER_REQUEST,
      PERMISSIONS.ASSET_TRANSFER_APPROVE,
      PERMISSIONS.ASSET_READ,
    ]);
    const url = new URL(request.url);
    const data = await listTransfers(user, {
      status: url.searchParams.get("status") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });
    return ok(data.items, metaFor(data.total, data.page, 20));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_TRANSFER_REQUEST);
    const input = await parseJson(request, transferApiSchema);

    const transfer = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM assets WHERE id = ${input.assetId} FOR UPDATE`;
      const asset = await tx.asset.findFirst({ where: { AND: [{ id: input.assetId }, assetScopeWhere(user)] } });
      if (!asset) throw new ApiError(404, "NOT_FOUND", "Asset not found.");
      if (["DISPOSED", "RETIRED", "INACTIVE"].includes(asset.status)) {
        throw new ApiError(422, "ASSET_NOT_TRANSFERABLE", "This asset is not eligible for transfer.");
      }
      const pending = await tx.assetTransfer.count({ where: { assetId: input.assetId, status: "PENDING" } });
      if (pending > 0) throw new ApiError(409, "CONFLICT", "A pending transfer already exists for this asset.");
      const destination = await resolveTransferDestination(tx, input);

      const record = await tx.assetTransfer.create({
        data: {
          assetId: input.assetId,
          fromEmployeeId: asset.currentAssigneeId,
          toEmployeeId: destination.employeeId,
          fromRoomId: asset.roomId,
          toRoomId: destination.roomId,
          fromDepartmentId: asset.departmentId,
          toDepartmentId: destination.departmentId,
          fromWingId: asset.wingId,
          toWingId: destination.wingId,
          reason: input.reason,
          notes: input.notes,
          requestedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_TRANSFER_REQUESTED",
          entityType: "Asset",
          entityId: input.assetId,
          summary: `Transfer requested for ${asset.assetTag} via API.`,
        },
      });
      return record;
    });

    return created(transfer);
  } catch (error) {
    return handleApiError(error);
  }
}
