import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSION_GROUPS, PERMISSIONS } from "@/lib/permissions";
import { handleApiError, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermissionOrThrow(PERMISSIONS.ROLE_MANAGE);
    return ok(PERMISSION_GROUPS);
  } catch (error) {
    return handleApiError(error);
  }
}
