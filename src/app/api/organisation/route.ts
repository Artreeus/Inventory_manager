import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { handleApiError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermissionOrThrow([PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE]);
    const [organisation, wings, departments, rooms] = await Promise.all([
      prisma.organisation.findFirst({
        select: { id: true, name: true, legalName: true, code: true, timezone: true, defaultLocale: true },
      }),
      prisma.wing.count({ where: { isActive: true } }),
      prisma.department.count({ where: { isActive: true } }),
      prisma.room.count({ where: { isActive: true } }),
    ]);
    return ok({ organisation, counts: { wings, departments, rooms } });
  } catch (error) {
    return handleApiError(error);
  }
}
