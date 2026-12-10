import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { handleApiError, metaFor, ok } from "@/lib/api";
import { listEmployees } from "@/server/services/organisation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.EMPLOYEE_READ_ALL,
      PERMISSIONS.EMPLOYEE_READ_WING,
      PERMISSIONS.EMPLOYEE_READ_SELF,
    ]);
    const url = new URL(request.url);
    const data = await listEmployees(user, {
      q: url.searchParams.get("q") ?? undefined,
      wingId: url.searchParams.get("wingId") ?? undefined,
      departmentId: url.searchParams.get("departmentId") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
    });
    return ok(data.items, metaFor(data.total, data.page, 20));
  } catch (error) {
    return handleApiError(error);
  }
}
