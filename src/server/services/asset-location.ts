import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type LocationInput = {
  wingId?: string | null;
  departmentId?: string | null;
  roomId?: string | null;
};

export async function resolveAssetLocation(input: LocationInput, db: Prisma.TransactionClient = prisma) {
  if (input.roomId) {
    const room = await db.room.findUnique({
      where: { id: input.roomId },
      select: { id: true, departmentId: true, department: { select: { wingId: true } } },
    });
    if (!room) return null;
    return { roomId: room.id, departmentId: room.departmentId, wingId: room.department.wingId };
  }
  if (input.departmentId) {
    const department = await db.department.findUnique({
      where: { id: input.departmentId },
      select: { id: true, wingId: true },
    });
    if (!department) return null;
    return { roomId: null, departmentId: department.id, wingId: department.wingId };
  }
  if (input.wingId && !await db.wing.findUnique({ where: { id: input.wingId }, select: { id: true } })) return null;
  return { roomId: null, departmentId: null, wingId: input.wingId ?? null };
}

export async function resolveTransferDestination(
  db: Prisma.TransactionClient,
  input: { toEmployeeId?: string | null; toRoomId?: string | null; toDepartmentId?: string | null; toWingId?: string | null },
) {
  if (input.toEmployeeId) {
    const employee = await db.employeeProfile.findFirst({
      where: { id: input.toEmployeeId, isActive: true, user: { status: "ACTIVE" } },
      select: { id: true, roomId: true, departmentId: true, wingId: true, user: { select: { name: true } } },
    });
    if (!employee) throw new ApiError(422, "INVALID_EMPLOYEE", "Select an active destination employee.");
    return { employeeId: employee.id, employeeName: employee.user.name, roomId: employee.roomId, departmentId: employee.departmentId, wingId: employee.wingId };
  }
  if (!input.toRoomId && !input.toDepartmentId) {
    throw new ApiError(422, "DESTINATION_REQUIRED", "Select a destination employee or location.");
  }
  const location = await resolveAssetLocation({ roomId: input.toRoomId, departmentId: input.toDepartmentId, wingId: input.toWingId }, db);
  if (!location) throw new ApiError(422, "INVALID_LOCATION", "The selected location could not be resolved.");
  return { ...location, employeeId: null, employeeName: null };
}
