import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { handleApiError, metaFor, ok } from "@/lib/api";
import { listUsers } from "@/server/services/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requirePermissionOrThrow(PERMISSIONS.USER_MANAGE);
    const url = new URL(request.url);
    const data = await listUsers({
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      role: url.searchParams.get("role") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
    });
    return ok(data.items, metaFor(data.total, data.page, 20));
  } catch (error) {
    return handleApiError(error);
  }
}
