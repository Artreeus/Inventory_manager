import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { handleApiError, metaFor, ok } from "@/lib/api";
import { listAuditLogs } from "@/server/services/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requirePermissionOrThrow(PERMISSIONS.AUDIT_READ);
    const url = new URL(request.url);
    const data = await listAuditLogs({
      q: url.searchParams.get("q") ?? undefined,
      action: url.searchParams.get("action") ?? undefined,
      entityType: url.searchParams.get("entityType") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
    });
    return ok(data.items, metaFor(data.total, data.page, 25));
  } catch (error) {
    return handleApiError(error);
  }
}
