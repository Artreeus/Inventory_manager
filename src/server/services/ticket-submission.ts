import type { z } from "zod";
import { ApiError } from "@/lib/api";
import { assetScopeWhere, employeeScopeWhere } from "@/lib/auth/guards";
import type { SessionUser } from "@/lib/auth/session";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { ticketCreateSchema } from "@/lib/validation";

async function resolveLocation(input: {
  roomId?: string;
  departmentId?: string;
  wingId?: string;
  requesterId?: string;
}) {
  let wingId = input.wingId || null;
  let departmentId = input.departmentId || null;
  let roomId = input.roomId || null;
  if (roomId) {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      select: { id: true, departmentId: true, department: { select: { wingId: true } } },
    });
    if (!room) return null;
    departmentId = room.departmentId;
    wingId = room.department.wingId;
  } else if (departmentId) {
    const department = await prisma.department.findUnique({ where: { id: departmentId }, select: { wingId: true } });
    if (!department) return null;
    wingId = department.wingId;
  } else if (wingId) {
    const wing = await prisma.wing.findUnique({ where: { id: wingId }, select: { id: true } });
    if (!wing) return null;
  }
  if (!wingId && input.requesterId) {
    const employee = await prisma.employeeProfile.findFirst({
      where: { userId: input.requesterId },
      select: { wingId: true, departmentId: true, roomId: true },
    });
    if (employee) {
      wingId = wingId ?? employee.wingId;
      departmentId = departmentId ?? employee.departmentId;
      roomId = roomId ?? employee.roomId;
    }
  }
  return { wingId, departmentId, roomId };
}

export async function ticketSubmissionReferences(user: SessionUser, input: z.infer<typeof ticketCreateSchema>) {
  const category = await prisma.serviceCategory.findUnique({ where: { id: input.categoryId } });
  if (!category || !category.isActive) throw new ApiError(422, "INVALID_CATEGORY", "Select an active service category.");

  let requester = { id: user.id, name: user.name };
  if (input.requesterId && input.requesterId !== user.id) {
    if (!hasPermission(user.permissions, PERMISSIONS.TICKET_CREATE_FOR_OTHERS)) {
      throw new ApiError(403, "FORBIDDEN", "You cannot submit requests on behalf of another employee.");
    }
    const employee = await prisma.employeeProfile.findFirst({
      where: { AND: [{ id: input.requesterId }, employeeScopeWhere(user)] },
      include: { user: { select: { id: true, name: true, status: true } } },
    });
    if (!employee || !employee.isActive || employee.user.status !== "ACTIVE") {
      throw new ApiError(422, "INVALID_REQUESTER", "Select an active employee as the requester.");
    }
    requester = { id: employee.user.id, name: employee.user.name };
  }

  let asset: { id: string; assetTag: string; name: string } | null = null;
  if (input.assetId) {
    const record = await prisma.asset.findFirst({
      where: { AND: [{ id: input.assetId, status: { notIn: ["DISPOSED", "RETIRED"] } }, assetScopeWhere(user)] },
      select: { id: true, assetTag: true, name: true },
    });
    if (!record) throw new ApiError(422, "INVALID_ASSET", "The selected asset is not available to you.");
    asset = record;
  }

  const location = await resolveLocation({
    roomId: input.roomId,
    departmentId: input.departmentId,
    wingId: input.wingId,
    requesterId: requester.id,
  });
  if (!location) throw new ApiError(422, "INVALID_LOCATION", "The selected location could not be resolved.");
  if (location.wingId && !hasPermission(user.permissions, PERMISSIONS.TICKET_READ_ALL) &&
      location.wingId !== user.employee?.wingId) {
    throw new ApiError(403, "FORBIDDEN", "The selected location is outside your wing.");
  }

  const prefixSetting = await prisma.systemSetting.findUnique({ where: { key: "ticket_prefix" } });
  const prefix =
    prefixSetting && typeof prefixSetting.value === "object" && prefixSetting.value !== null
      ? String((prefixSetting.value as Record<string, unknown>).prefix ?? "ICT-REQ")
      : "ICT-REQ";

  return { category, requester, asset, location, prefix };
}
