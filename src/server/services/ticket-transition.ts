import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { assertPermission, ticketScopeWhere } from "@/lib/auth/guards";
import type { SessionUser } from "@/lib/auth/session";
import { TICKET_TRANSITIONS, TICKET_TRANSITION_PERMISSIONS, type TicketStatusValue } from "@/lib/constants";
import { notifyUsers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { deadlinesFor, loadSlaContext } from "./tickets";

export async function transitionTicket(
  user: SessionUser,
  ticketId: string,
  toStatus: TicketStatusValue,
  options: {
    note?: string | null;
    resolutionNotes?: string | null;
    resolutionCategory?: string | null;
    holdReason?: string | null;
  } = {},
) {
  const ticket = await prisma.serviceTicket.findFirst({ where: { AND: [{ id: ticketId }, ticketScopeWhere(user)] } });
  if (!ticket) throw new ApiError(404, "NOT_FOUND", "Ticket not found or outside your access scope.");

  const from = ticket.status;
  const allowed = TICKET_TRANSITIONS[from] ?? [];
  if (!allowed.includes(toStatus)) {
    throw new ApiError(422, "INVALID_TRANSITION", `A ticket cannot move from ${from.replaceAll("_", " ").toLowerCase()} to ${toStatus.replaceAll("_", " ").toLowerCase()}.`);
  }
  const required = TICKET_TRANSITION_PERMISSIONS[`${from}->${toStatus}`];
  if (!required) throw new ApiError(422, "INVALID_TRANSITION", "This transition is unavailable.");
  assertPermission(user, required);

  if (toStatus === "ASSIGNED") {
    throw new ApiError(422, "ASSIGNMENT_REQUIRED", "Use the assignment workflow to select a technician.");
  }
  if ((toStatus === "ACCEPTED" || toStatus === "IN_PROGRESS") && !ticket.assignedToId) {
    throw new ApiError(422, "ASSIGNMENT_REQUIRED", "Assign a technician before starting work.");
  }

  if (toStatus === "RESOLVED" && (options.resolutionNotes ?? "").trim().length < 10) {
    throw new ApiError(422, "RESOLUTION_REQUIRED", "Resolution details must be at least 10 characters.");
  }
  if (toStatus === "CLOSED" && !(ticket.resolutionNotes ?? "").trim()) {
    throw new ApiError(422, "RESOLUTION_REQUIRED", "A ticket cannot be closed without resolution details.");
  }
  if (toStatus === "ON_HOLD" && !options.holdReason?.trim()) {
    throw new ApiError(422, "HOLD_REASON_REQUIRED", "A reason is required to place a ticket on hold.");
  }

  const now = new Date();
  const data: Prisma.ServiceTicketUpdateManyMutationInput = { status: toStatus, lastStatusChangedAt: now };
  if (toStatus === "ACCEPTED") {
    data.assignedAt = ticket.assignedAt ?? now;
  }
  if (toStatus === "IN_PROGRESS") {
    if (ticket.onHoldAt) {
      data.holdMinutes = ticket.holdMinutes + Math.max(0, Math.round((now.getTime() - ticket.onHoldAt.getTime()) / 60_000));
      data.onHoldAt = null;
    }
    if (!ticket.firstResponseAt) {
      data.firstResponseAt = now;
      data.responseBreached = Boolean(ticket.slaResponseDueAt && now > ticket.slaResponseDueAt);
    }
  }
  if (toStatus === "ON_HOLD") data.onHoldAt = now;
  if (toStatus === "RESOLVED") {
    data.resolvedAt = now;
    data.resolutionNotes = options.resolutionNotes;
    data.resolutionCategory = options.resolutionCategory;
    data.resolutionBreached = ticket.resolutionBreached || Boolean(ticket.slaResolutionDueAt && now > ticket.slaResolutionDueAt);
  }
  if (toStatus === "CLOSED") data.closedAt = now;
  if (toStatus === "CANCELLED") data.cancelledAt = now;
  if (toStatus === "REOPENED") {
    const context = await loadSlaContext();
    const deadlines = deadlinesFor(context, ticket.priority, now);
    data.resolvedAt = null;
    data.closedAt = null;
    data.cancelledAt = null;
    data.onHoldAt = null;
    data.reopenedCount = ticket.reopenedCount + 1;
    data.slaResolutionDueAt = deadlines.resolutionDueAt;
    data.lastStatusChangedAt = now;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const change = await tx.serviceTicket.updateMany({
      where: { AND: [{ id: ticketId, status: ticket.status, updatedAt: ticket.updatedAt }, ticketScopeWhere(user)] },
      data,
    });
    if (!change.count) throw new ApiError(409, "TICKET_CHANGED", "The ticket changed. Refresh and try again.");
    await tx.ticketStatusHistory.create({
      data: {
        ticketId,
        fromStatus: from,
        toStatus,
        changedById: user.id,
        note: options.note || options.holdReason || options.resolutionNotes || null,
      },
    });
    if (toStatus === "ACCEPTED" && ticket.assignedToId) {
      await tx.ticketAssignment.updateMany({
        where: { ticketId, technicianId: ticket.assignedToId, isActive: true, acceptedAt: null },
        data: { acceptedAt: now },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: "TICKET_STATUS_CHANGED",
        entityType: "ServiceTicket",
        entityId: ticketId,
        summary: `${ticket.ticketNumber} moved from ${from} to ${toStatus}.`,
        before: { status: from } as never,
        after: { status: toStatus } as never,
        metadata: { note: options.note || options.holdReason || null } as never,
      },
    });
    return tx.serviceTicket.findUniqueOrThrow({ where: { id: ticketId } });
  });

  const notifyType =
    toStatus === "RESOLVED"
      ? "TICKET_RESOLVED"
      : toStatus === "CLOSED"
        ? "TICKET_CLOSED"
        : toStatus === "REOPENED"
          ? "TICKET_REOPENED"
          : "TICKET_STATUS";
  const requesterMessage =
    toStatus === "RESOLVED"
      ? `${ticket.ticketNumber} has been resolved. Please confirm the fix.`
      : toStatus === "ACCEPTED" || toStatus === "IN_PROGRESS"
        ? `${ticket.ticketNumber} is being worked on.`
        : `Your request ${ticket.ticketNumber} is now ${toStatus.replaceAll("_", " ").toLowerCase()}.`;

  await notifyUsers({
    userIds: [ticket.requesterId],
    type: notifyType,
    title: `Request ${toStatus.replaceAll("_", " ").toLowerCase()}`,
    body: requesterMessage,
    href: `/tickets/${ticketId}`,
    category: "TICKET",
    organisationId: user.organisation?.id,
    email: toStatus === "RESOLVED",
  });

  if (ticket.assignedToId && ticket.assignedToId !== user.id && ticket.assignedToId !== ticket.requesterId) {
    await notifyUsers({
      userIds: [ticket.assignedToId],
      type: notifyType,
      title: "Request updated",
      body: `${ticket.ticketNumber} is now ${toStatus.replaceAll("_", " ").toLowerCase()}.`,
      href: `/tickets/${ticketId}`,
      category: "TICKET",
      organisationId: user.organisation?.id,
    });
  }

  return updated;
}
