import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, created, handleApiError, ok, parseJson } from "@/lib/api";
import { roomSchema } from "@/lib/validation";
import { listRooms } from "@/server/services/organisation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requirePermissionOrThrow([PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE]);
    const url = new URL(request.url);
    const { items } = await listRooms({
      wingId: url.searchParams.get("wingId") ?? undefined,
      departmentId: url.searchParams.get("departmentId") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });
    return ok(items);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
    const input = await parseJson(request, roomSchema);
    const room = await prisma.$transaction(async (tx) => {
      const record = await tx.room.create({
        data: {
          departmentId: input.departmentId,
          name: input.name,
          number: input.number,
          floor: input.floor ?? null,
          building: input.building ?? null,
          capacity: input.capacity ?? null,
        },
      });
      await tx.auditLog.create({
        data: { actorId: user.id, actorName: user.name, action: "ROOM_CREATED", entityType: "Room", entityId: record.id, summary: `Created room ${record.number} via API.` },
      });
      return record;
    });
    return created(room);
  } catch (error) {
    return handleApiError(error);
  }
}
