import { prisma } from "@/lib/prisma";
import { canAccessTicket, requirePermissionOrThrow } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, created, handleApiError, ok, parseJson } from "@/lib/api";
import { ticketCommentSchema } from "@/lib/validation";
import { canSeeInternalNotes } from "@/server/services/tickets";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.TICKET_READ_OWN,
      PERMISSIONS.TICKET_READ_ALL,
      PERMISSIONS.TICKET_READ_WING,
      PERMISSIONS.TICKET_READ_ASSIGNED,
    ]);
    const { id } = await params;
    if (!(await canAccessTicket(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found or outside your access scope.");
    }
    const comments = await prisma.ticketComment.findMany({
      where: {
        ticketId: id,
        ...(canSeeInternalNotes(user) ? {} : { visibility: "PUBLIC" }),
      },
      orderBy: { createdAt: "asc" },
      include: { author: { select: { id: true, name: true } } },
    });
    return ok(comments);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_COMMENT_PUBLIC);
    const { id } = await params;
    if (!(await canAccessTicket(user, id))) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found or outside your access scope.");
    }
    const input = await parseJson(request, ticketCommentSchema);
    if (input.visibility === "INTERNAL" && !hasPermission(user.permissions, [PERMISSIONS.TICKET_COMMENT_INTERNAL, PERMISSIONS.TICKET_MANAGE])) {
      throw new ApiError(403, "FORBIDDEN", "You cannot post internal notes.");
    }
    const comment = await prisma.$transaction(async (tx) => {
      const record = await tx.ticketComment.create({
        data: { ticketId: id, authorId: user.id, body: input.body, visibility: input.visibility },
        include: { author: { select: { id: true, name: true } } },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: input.visibility === "INTERNAL" ? "TICKET_INTERNAL_NOTE" : "TICKET_COMMENT_ADDED",
          entityType: "ServiceTicket",
          entityId: id,
          summary: `Comment added to ticket ${id} via API.`,
        },
      });
      return record;
    });
    return created(comment);
  } catch (error) {
    return handleApiError(error);
  }
}
