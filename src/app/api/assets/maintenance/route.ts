import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assetScopeWhere, requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, metaFor, ok, parseJson } from "@/lib/api";
import { maintenanceSchema } from "@/lib/validation";
import { listMaintenance } from "@/server/services/assets";
import { toDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const maintenanceApiSchema = maintenanceSchema.extend({ assetId: z.string().min(1) });

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.ASSET_MAINTENANCE_MANAGE,
      PERMISSIONS.ASSET_READ,
      PERMISSIONS.ASSET_READ_WING,
    ]);
    const url = new URL(request.url);
    const data = await listMaintenance(user, {
      status: url.searchParams.get("status") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
    });
    return ok(data.items, { ...metaFor(data.total, data.page, 20), totalSpend: data.totalSpend });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_MAINTENANCE_MANAGE);
    const input = await parseJson(request, maintenanceApiSchema);

    const record = await prisma.$transaction(async (tx) => {
      const asset = await tx.asset.findFirst({ where: { AND: [{ id: input.assetId }, assetScopeWhere(user)] } });
      if (!asset) throw new ApiError(404, "NOT_FOUND", "Asset not found.");
      if (["DISPOSED", "RETIRED"].includes(asset.status)) {
        throw new ApiError(422, "ASSET_NOT_MAINTAINABLE", "Maintenance cannot be recorded for retired or disposed assets.");
      }
      const createdRecord = await tx.assetMaintenance.create({
        data: {
          assetId: input.assetId,
          type: input.type,
          problemDescription: input.problemDescription,
          maintenanceDate: toDate(input.maintenanceDate) ?? new Date(),
          technicianId: input.technicianId ?? user.id,
          serviceProvider: input.serviceProvider,
          cost: input.cost ?? null,
          partsReplaced: input.partsReplaced,
          workPerformed: input.workPerformed,
          downtimeHours: input.downtimeHours ?? null,
          resolution: input.resolution,
          nextMaintenanceDate: toDate(input.nextMaintenanceDate),
          status: input.status,
          createdById: user.id,
        },
      });
      const nextStatus =
        input.status === "OPEN"
          ? "UNDER_MAINTENANCE"
          : input.status === "CANCELLED" && asset.status !== "UNDER_MAINTENANCE"
            ? asset.status
            : asset.currentAssigneeId
              ? "ASSIGNED"
              : "AVAILABLE";
      await tx.asset.update({ where: { id: input.assetId }, data: { status: nextStatus, updatedById: user.id } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_MAINTENANCE_RECORDED",
          entityType: "Asset",
          entityId: input.assetId,
          summary: `Recorded ${input.type} maintenance for ${asset.assetTag} via API.`,
        },
      });
      return createdRecord;
    });

    return created(record);
  } catch (error) {
    return handleApiError(error);
  }
}
