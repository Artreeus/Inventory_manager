import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, handleApiError, metaFor, ok, parseJson } from "@/lib/api";
import { listNotifications } from "@/server/services/admin";

export const dynamic = "force-dynamic";

const markReadSchema = z.object({ id: z.string().optional(), all: z.boolean().optional() });

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow(PERMISSIONS.NOTIFICATION_READ);
    const url = new URL(request.url);
    const data = await listNotifications(user, {
      unread: url.searchParams.get("unread") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
    });
    return ok(data.items, { ...metaFor(data.total, data.page, 20), unreadCount: data.unreadCount });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.NOTIFICATION_READ);
    const input = await parseJson(request, markReadSchema);
    const now = new Date();
    if (input.all) {
      await prisma.notification.updateMany({ where: { userId: user.id, readAt: null, channel: { not: "EMAIL" } }, data: { readAt: now } });
    } else if (input.id) {
      await prisma.notification.updateMany({ where: { id: input.id, userId: user.id, readAt: null, channel: { not: "EMAIL" } }, data: { readAt: now } });
    }
    return ok({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
