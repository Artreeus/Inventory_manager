import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { handleApiError, ok } from "@/lib/api";
import { getSystemSettingsData } from "@/server/services/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requirePermissionOrThrow(PERMISSIONS.SETTINGS_MANAGE);
    return ok(await getSystemSettingsData());
  } catch (error) {
    return handleApiError(error);
  }
}
