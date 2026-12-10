import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assetScopeWhere, requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, metaFor, ok, pagination, parseJson } from "@/lib/api";
import { assetAssignmentSchema } from "@/lib/validation";
import { resolveAssetLocation } from "@/server/services/asset-location";

export const dynamic = "force-dynamic";

const assignApiSchema = assetAssignmentSchema.extend({ assetId: z.string().min(1) });

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.ASSET_READ,
      PERMISSIONS.ASSET_READ_WING,
      PERMISSIONS.ASSET_READ_OWN,
    ]);
    const url = new URL(request.url);
    const { page, pageSize, skip, take } = pagination(url.searchParams);
    const where = { asset: { is: assetScopeWhere(user) } };
    const [items, total] = await Promise.all([
      prisma.assetAssignment.findMany({
        where,
        orderBy: { assignedAt: "desc" },
        skip,
        take,
        include: {
          asset: { select: { id: true, assetTag: true, name: true } },
          employee: { include: { user: { select: { name: true } } } },
          wing: { select: { name: true } },
          department: { select: { name: true } },
          room: { select: { number: true } },
        },
      }),
      prisma.assetAssignment.count({ where }),
    ]);
    return ok(items, metaFor(total, page, pageSize));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_ASSIGN);
    const input = await parseJson(request, assignApiSchema);

    const assignment = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM assets WHERE id = ${input.assetId} FOR UPDATE`;
      const asset = await tx.asset.findFirst({ where: { AND: [{ id: input.assetId }, assetScopeWhere(user)] } });
      if (!asset) throw new ApiError(404, "NOT_FOUND", "Asset not found.");
      if (["UNDER_MAINTENANCE", "RETIRED", "DISPOSED"].includes(asset.status)) {
        throw new ApiError(422, "ASSET_NOT_ASSIGNABLE", "Asset cannot be assigned in its current status.");
      }

      const employee = input.employeeId
        ? await tx.employeeProfile.findFirst({
            where: { id: input.employeeId, isActive: true, user: { status: "ACTIVE" } },
            select: { id: true, wingId: true, departmentId: true, roomId: true },
          })
        : null;
      if (input.employeeId && !employee) {
        throw new ApiError(422, "INVALID_EMPLOYEE", "Select an active employee.");
      }
      const roomId = input.roomId ?? (employee ? employee.roomId : asset.roomId);
      if (!employee && !roomId) throw new ApiError(422, "DESTINATION_REQUIRED", "Select an employee or a room.");
      const location = await resolveAssetLocation({
        wingId: input.wingId ?? employee?.wingId ?? asset.wingId,
        departmentId: input.departmentId ?? employee?.departmentId ?? asset.departmentId,
        roomId,
      }, tx);
      if (!location) throw new ApiError(422, "INVALID_LOCATION", "The selected location could not be resolved.");

      await tx.assetAssignment.updateMany({
        where: { assetId: input.assetId, isCurrent: true },
        data: { isCurrent: false, status: "ENDED", endedAt: new Date() },
      });
      const createdRecord = await tx.assetAssignment.create({
        data: {
          assetId: input.assetId,
          employeeId: employee?.id ?? null,
          ...location,
          assignedById: user.id,
          handoverNotes: input.handoverNotes,
          conditionAtHandover: input.conditionAtHandover ?? asset.condition,
        },
      });
      await tx.asset.update({
        where: { id: input.assetId },
        data: {
          currentAssigneeId: employee?.id ?? null,
          wingId: createdRecord.wingId,
          departmentId: createdRecord.departmentId,
          roomId: createdRecord.roomId,
          status: employee ? "ASSIGNED" : "IN_USE",
          updatedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_ASSIGNED",
          entityType: "Asset",
          entityId: input.assetId,
          summary: `Assigned ${asset.assetTag} via API.`,
        },
      });
      return createdRecord;
    });

    return created(assignment);
  } catch (error) {
    return handleApiError(error);
  }
}
