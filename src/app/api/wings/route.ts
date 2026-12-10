import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, ok, parseJson } from "@/lib/api";
import { wingSchema } from "@/lib/validation";
import { listWings } from "@/server/services/organisation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requirePermissionOrThrow([PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE]);
    const q = new URL(request.url).searchParams.get("q") ?? undefined;
    return ok(await listWings(q));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
    const input = await parseJson(request, wingSchema);
    const org = await prisma.organisation.findFirst({ select: { id: true } });
    if (!org) throw new ApiError(500, "ORG_MISSING", "Organisation record missing.");

    const wing = await prisma.$transaction(async (tx) => {
      const record = await tx.wing.create({
        data: {
          organisationId: org.id,
          name: input.name,
          code: input.code.toUpperCase(),
          description: input.description ?? null,
          sortOrder: input.sortOrder ?? 10,
        },
      });
      await tx.auditLog.create({
        data: { actorId: user.id, actorName: user.name, action: "WING_CREATED", entityType: "Wing", entityId: record.id, summary: `Created wing ${record.name} via API.` },
      });
      return record;
    });
    return created(wing);
  } catch (error) {
    return handleApiError(error);
  }
}
