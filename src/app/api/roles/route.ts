import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { handleApiError, ok } from "@/lib/api";
import { listRolesWithPermissions } from "@/server/services/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermissionOrThrow(PERMISSIONS.ROLE_MANAGE);
    return ok(await listRolesWithPermissions());
  } catch (error) {
    return handleApiError(error);
  }
}
