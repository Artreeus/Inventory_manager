import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, created, handleApiError, ok, parseJson } from "@/lib/api";
import { departmentSchema } from "@/lib/validation";
import { listDepartments } from "@/server/services/organisation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requirePermissionOrThrow([PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE]);
    const url = new URL(request.url);
    const { items } = await listDepartments({
      wingId: url.searchParams.get("wingId") ?? undefined,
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
    const input = await parseJson(request, departmentSchema);
    const dept = await prisma.$transaction(async (tx) => {
      const record = await tx.department.create({
        data: { wingId: input.wingId, name: input.name, code: input.code.toUpperCase(), description: input.description ?? null },
      });
      await tx.auditLog.create({
        data: { actorId: user.id, actorName: user.name, action: "DEPARTMENT_CREATED", entityType: "Department", entityId: record.id, summary: `Created department ${record.name} via API.` },
      });
      return record;
    });
    return created(dept);
  } catch (error) {
    return handleApiError(error);
  }
}
