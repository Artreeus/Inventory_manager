import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow, ticketScopeWhere } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { ApiError, assertSameOrigin, handleApiError, ok, parseJson } from "@/lib/api";
import { TICKET_STATUSES } from "@/lib/constants";
import { transitionTicket } from "@/server/services/ticket-transition";
import { getTicket } from "@/server/services/tickets";

export const dynamic = "force-dynamic";

const patchTicketSchema = z.object({
  toStatus: z.enum(TICKET_STATUSES).optional(),
  note: z.string().trim().max(2000).optional(),
  resolutionNotes: z.string().trim().max(5000).optional(),
  resolutionCategory: z.string().trim().max(100).optional(),
  holdReason: z.string().trim().max(500).optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.TICKET_READ_OWN,
      PERMISSIONS.TICKET_READ_ALL,
      PERMISSIONS.TICKET_READ_WING,
      PERMISSIONS.TICKET_READ_ASSIGNED,
    ]);
    const { id } = await params;
    const ticket = await getTicket(user, id);
    if (!ticket) throw new ApiError(404, "NOT_FOUND", "Ticket not found or outside your access scope.");
    return ok(ticket);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow([
      PERMISSIONS.TICKET_UPDATE,
      PERMISSIONS.TICKET_RESOLVE,
      PERMISSIONS.TICKET_CLOSE,
      PERMISSIONS.TICKET_REOPEN,
      PERMISSIONS.TICKET_HOLD,
      PERMISSIONS.TICKET_CANCEL,
      PERMISSIONS.TICKET_FEEDBACK,
      PERMISSIONS.TICKET_MANAGE,
    ]);
    const { id } = await params;
    const input = await parseJson(request, patchTicketSchema);
    if (input.toStatus) return ok(await transitionTicket(user, id, input.toStatus, input));

    const ticket = await prisma.serviceTicket.findFirst({ where: { AND: [{ id }, ticketScopeWhere(user)] } });
    if (!ticket) throw new ApiError(404, "NOT_FOUND", "Ticket not found or outside your access scope.");
    return ok(ticket);
  } catch (error) {
    return handleApiError(error);
  }
}
