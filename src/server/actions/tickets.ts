"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma, type Priority, type TicketStatus } from "@prisma/client";
import { ApiError } from "@/lib/api";
import { ticketSubmissionReferences } from "@/server/services/ticket-submission";
import { transitionTicket } from "@/server/services/ticket-transition";
import { prisma } from "@/lib/prisma";
import {
  AuthorizationError,
  requirePermissionOrThrow,
  ticketScopeWhere,
} from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { notifyUsers, usersWithPermission } from "@/lib/notifications";
import { generateTicketNumber } from "@/lib/identifiers";
import {
  failure,
  formToObject,
  success,
  validationError,
  type ActionState,
} from "@/lib/form";
import {
  ticketAssignSchema,
  ticketCommentSchema,
  ticketCreateSchema,
  ticketEscalateSchema,
  ticketFeedbackSchema,
  ticketPrioritySchema,
  ticketReopenSchema,
  ticketStatusSchema,
} from "@/lib/validation";
import {
  type TicketStatusValue,
} from "@/lib/constants";
import { deadlinesFor, loadSlaContext } from "@/server/services/tickets";
import { deleteStoredFile, maxUploadBytes, saveUpload, UploadError } from "@/lib/storage";
import type { SessionUser } from "@/lib/auth/session";

const OPEN_STATUSES: TicketStatusValue[] = [
  "NEW",
  "SUBMITTED",
  "UNDER_REVIEW",
  "ASSIGNED",
  "ACCEPTED",
  "IN_PROGRESS",
  "ON_HOLD",
  "RESOLVED",
  "EMPLOYEE_CONFIRMATION",
  "REOPENED",
];

function prismaFailure(error: unknown): ActionState {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return failure("A duplicate record was detected. Refresh and try again.");
    if (error.code === "P2003") return failure("A referenced record no longer exists.");
  }
  console.error("[tickets:action]", error);
  return failure("The request could not be completed. Please review the details and try again.");
}

async function loadTicketOrFail(user: SessionUser, id: string) {
  const ticket = await prisma.serviceTicket.findFirst({
    where: { AND: [{ id }, ticketScopeWhere(user)] },
    include: { category: { select: { name: true } }, asset: { select: { assetTag: true } } },
  });
  if (!ticket) return null;
  return ticket;
}

function ticketLink(id: string) {
  return `/tickets/${id}`;
}

export async function createTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_CREATE);
  const parsed = ticketCreateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  let references;
  try {
    references = await ticketSubmissionReferences(user, input);
  } catch (error) {
    if (error instanceof ApiError) return failure(error.message);
    return prismaFailure(error);
  }
  const { category, requester, asset, location, prefix } = references;

  const context = await loadSlaContext();
  const deadlines = deadlinesFor(context, input.priority as Priority, new Date());
  let uploadedFile: Awaited<ReturnType<typeof saveUpload>> | null = null;
  const attachmentEntry = formData.get("attachment");
  if (attachmentEntry instanceof File && attachmentEntry.size > 0) {
    try {
      uploadedFile = await saveUpload(attachmentEntry, await maxUploadBytes());
    } catch (err) {
      return failure(err instanceof UploadError ? err.message : "Invalid attachment file.");
    }
  }

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      const ticketNumber = await generateTicketNumber(tx, prefix);
      const ticket = await tx.serviceTicket.create({
        data: {
          ticketNumber,
          title: input.title,
          description: input.description,
          categoryId: category.id,
          assetId: asset?.id ?? null,
          requesterId: requester.id,
          createdById: user.id,
          wingId: location.wingId,
          departmentId: location.departmentId,
          roomId: location.roomId,
          contactPhone: input.contactPhone,
          contactEmail: input.contactEmail,
          preferredVisitAt: input.preferredVisitAt ? new Date(input.preferredVisitAt) : null,
          priority: input.priority,
          status: "SUBMITTED",
          submittedAt: new Date(),
          slaResponseDueAt: deadlines.responseDueAt,
          slaResolutionDueAt: deadlines.resolutionDueAt,
          lastStatusChangedAt: new Date(),
        },
      });
      if (uploadedFile) {
        await tx.ticketAttachment.create({
          data: {
            ticketId: ticket.id,
            name: uploadedFile.name,
            storageKey: uploadedFile.storageKey,
            mimeType: uploadedFile.mimeType,
            size: uploadedFile.size,
            uploadedById: user.id,
          },
        });
      }
      await tx.ticketStatusHistory.create({
        data: {
          ticketId: ticket.id,
          fromStatus: null,
          toStatus: "SUBMITTED",
          changedById: user.id,
          note: "Request submitted.",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "TICKET_CREATED",
          entityType: "ServiceTicket",
          entityId: ticket.id,
          summary: `Submitted request ${ticket.ticketNumber} (${ticket.title}).`,
          after: {
            ticketNumber: ticket.ticketNumber,
            priority: ticket.priority,
            status: ticket.status,
            category: category.name,
            requester: requester.name,
            asset: asset?.assetTag ?? null,
          } as never,
        },
      });
      return ticket;
    });
  } catch (error) {
    if (uploadedFile) await deleteStoredFile(uploadedFile.storageKey);
    return prismaFailure(error);
  }

  const recipients = await usersWithPermission(PERMISSIONS.TICKET_ASSIGN);
  await notifyUsers({
    userIds: recipients,
    type: "TICKET_CREATED",
    title: `New ${input.priority.toLowerCase()} priority request`,
    body: `${requester.name} submitted ${created.ticketNumber}: ${created.title}`,
    href: ticketLink(created.id),
    category: "TICKET",
    organisationId: user.organisation?.id,
    email: ["HIGH", "CRITICAL"].includes(input.priority),
  });

  if (requester.id !== user.id) {
    await notifyUsers({
      userIds: [requester.id],
      type: "TICKET_CREATED",
      title: "A request was submitted for you",
      body: `${user.name} submitted ${created.ticketNumber}: ${created.title}`,
      href: ticketLink(created.id),
      category: "TICKET",
      organisationId: user.organisation?.id,
    });
  }

  revalidatePath("/tickets");
  revalidatePath("/dashboard");
  redirect(`/tickets/${created.id}?created=1`);
}

export async function assignTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_ASSIGN);
  const ticketId = String(formData.get("ticketId") ?? "");
  const parsed = ticketAssignSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (!ticketId) return failure("Missing ticket reference.");

  const ticket = await loadTicketOrFail(user, ticketId);
  if (!ticket) return failure("Ticket not found or outside your access scope.");
  if (["CLOSED", "CANCELLED", "REJECTED"].includes(ticket.status)) {
    return failure("Reopen the ticket before assigning it.");
  }

  const technician = await prisma.user.findFirst({
    where: {
      id: parsed.data.technicianId,
      status: "ACTIVE",
      roles: { some: { role: { key: { in: ["TECHNICIAN", "ICT_ADMIN", "SUPER_ADMIN"] } } } },
    },
    select: { id: true, name: true },
  });
  if (!technician) return failure("Select an active technician or ICT administrator.");

  const nextStatus: TicketStatus = "ASSIGNED";
  try {
    await prisma.$transaction(async (tx) => {
      const now = new Date();
      const updated = await tx.serviceTicket.updateMany({
        where: { AND: [{ id: ticketId, updatedAt: ticket.updatedAt }, ticketScopeWhere(user)] },
        data: {
          assignedToId: technician.id,
          assignedAt: now,
          status: nextStatus,
          dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : ticket.dueAt,
          lastStatusChangedAt: now,
        },
      });
      if (!updated.count) throw new ApiError(409, "TICKET_CHANGED", "The ticket changed. Refresh and try again.");
      await tx.ticketAssignment.updateMany({
        where: { ticketId, isActive: true },
        data: { isActive: false, endedAt: now },
      });
      await tx.ticketAssignment.create({
        data: { ticketId, technicianId: technician.id, assignedById: user.id, notes: parsed.data.notes },
      });
      if (ticket.status !== nextStatus) {
        await tx.ticketStatusHistory.create({
          data: {
            ticketId,
            fromStatus: ticket.status,
            toStatus: nextStatus,
            changedById: user.id,
            note: `Assigned to ${technician.name}.`,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: ticket.assignedToId ? "TICKET_REASSIGNED" : "TICKET_ASSIGNED",
          entityType: "ServiceTicket",
          entityId: ticketId,
          summary: `Assigned ${ticket.ticketNumber} to ${technician.name}.`,
          before: { assignedToId: ticket.assignedToId, status: ticket.status } as never,
          after: { assignedToId: technician.id, status: nextStatus } as never,
        },
      });
    });
  } catch (error) {
    if (error instanceof ApiError) return failure(error.message);
    return prismaFailure(error);
  }

  await notifyUsers({
    userIds: [technician.id],
    type: "TICKET_ASSIGNED",
    title: "Service request assigned to you",
    body: `${ticket.ticketNumber}: ${ticket.title}${parsed.data.notes ? ` — ${parsed.data.notes}` : ""}`,
    href: ticketLink(ticketId),
    category: "TICKET",
    organisationId: user.organisation?.id,
    email: true,
  });
  await notifyUsers({
    userIds: [ticket.requesterId],
    type: "TICKET_ASSIGNED",
    title: "Your request has been assigned",
    body: `${ticket.ticketNumber} is now with ${technician.name}.`,
    href: ticketLink(ticketId),
    category: "TICKET",
    organisationId: user.organisation?.id,
  });

  revalidatePath(ticketLink(ticketId));
  revalidatePath("/tickets");
  revalidatePath("/workspace");
  return success("Ticket assigned.");
}

async function performTransition(
  user: SessionUser,
  ticketId: string,
  toStatus: TicketStatusValue,
  options: Parameters<typeof transitionTicket>[3] = {},
): Promise<ActionState> {
  try {
    await transitionTicket(user, ticketId, toStatus, options);
  } catch (error) {
    if (error instanceof ApiError) return failure(error.message);
    if (error instanceof AuthorizationError) throw error;
    return prismaFailure(error);
  }

  revalidatePath(ticketLink(ticketId));
  revalidatePath("/tickets");
  revalidatePath("/workspace");
  revalidatePath("/dashboard");
  return success(`Status changed to ${toStatus.replaceAll("_", " ").toLowerCase()}.`);
}

export async function acceptTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  return performTransition(await requirePermissionOrThrow(PERMISSIONS.TICKET_UPDATE), String(formData.get("ticketId") ?? ""), "ACCEPTED", {
    note: "Assignment accepted.",
  });
}

export async function startTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  return performTransition(await requirePermissionOrThrow(PERMISSIONS.TICKET_UPDATE), String(formData.get("ticketId") ?? ""), "IN_PROGRESS", {
    note: "Work started.",
  });
}

export async function holdTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_HOLD);
  const holdReason = String(formData.get("holdReason") ?? "").trim().slice(0, 500);
  return performTransition(user, String(formData.get("ticketId") ?? ""), "ON_HOLD", { holdReason });
}

export async function resumeTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  return performTransition(await requirePermissionOrThrow(PERMISSIONS.TICKET_UPDATE), String(formData.get("ticketId") ?? ""), "IN_PROGRESS", {
    note: "Work resumed.",
  });
}

export async function resolveTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_RESOLVE);
  const parsed = ticketStatusSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  return performTransition(user, String(formData.get("ticketId") ?? ""), "RESOLVED", {
    resolutionNotes: parsed.data.resolutionNotes,
    resolutionCategory: parsed.data.resolutionCategory,
  });
}

export async function closeTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_CLOSE);
  const parsed = ticketStatusSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  return performTransition(user, String(formData.get("ticketId") ?? ""), "CLOSED", { note: parsed.data.note });
}

export async function cancelTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_CANCEL);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || "Request cancelled by ICT.";
  return performTransition(user, String(formData.get("ticketId") ?? ""), "CANCELLED", { note });
}

export async function changeTicketStatusAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_UPDATE);
  const parsed = ticketStatusSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  return performTransition(user, String(formData.get("ticketId") ?? ""), parsed.data.toStatus as TicketStatusValue, {
    note: parsed.data.note,
    resolutionNotes: parsed.data.resolutionNotes,
    resolutionCategory: parsed.data.resolutionCategory,
    holdReason: parsed.data.holdReason,
  });
}

export async function addTicketCommentAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_COMMENT_PUBLIC);
  const ticketId = String(formData.get("ticketId") ?? "");
  const parsed = ticketCommentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const ticket = await loadTicketOrFail(user, ticketId);
  if (!ticket) return failure("Ticket not found or outside your access scope.");
  if (ticket.status === "CANCELLED") return failure("Comments are closed on cancelled requests.");

  if (parsed.data.visibility === "INTERNAL") {
    if (!hasPermission(user.permissions, [PERMISSIONS.TICKET_COMMENT_INTERNAL, PERMISSIONS.TICKET_MANAGE])) {
      return failure("You cannot add internal notes.");
    }
  }

  const isStaff = hasPermission(user.permissions, [PERMISSIONS.TICKET_UPDATE, PERMISSIONS.TICKET_MANAGE]);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.ticketComment.create({
        data: {
          ticketId,
          authorId: user.id,
          body: parsed.data.body,
          visibility: parsed.data.visibility,
        },
      });
      if (isStaff && parsed.data.visibility === "PUBLIC" && !ticket.firstResponseAt) {
        const now = new Date();
        await tx.serviceTicket.update({
          where: { id: ticketId },
          data: {
            firstResponseAt: now,
            responseBreached: Boolean(ticket.slaResponseDueAt && now > ticket.slaResponseDueAt),
          },
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: parsed.data.visibility === "INTERNAL" ? "TICKET_INTERNAL_NOTE" : "TICKET_COMMENT_ADDED",
          entityType: "ServiceTicket",
          entityId: ticketId,
          summary: `Comment added to ${ticket.ticketNumber}.`,
        },
      });
    });
  } catch (error) {
    return prismaFailure(error);
  }

  const recipients = new Set<string>();
  if (parsed.data.visibility === "PUBLIC") {
    if (ticket.requesterId !== user.id) recipients.add(ticket.requesterId);
    if (ticket.assignedToId && ticket.assignedToId !== user.id) recipients.add(ticket.assignedToId);
  } else if (ticket.assignedToId && ticket.assignedToId !== user.id) {
    recipients.add(ticket.assignedToId);
  }
  await notifyUsers({
    userIds: [...recipients],
    type: "TICKET_COMMENT",
    title: parsed.data.visibility === "INTERNAL" ? "Internal note added" : "New comment on your request",
    body: `${ticket.ticketNumber}: ${parsed.data.body.slice(0, 160)}`,
    href: ticketLink(ticketId),
    category: "TICKET",
    organisationId: user.organisation?.id,
  });

  revalidatePath(ticketLink(ticketId));
  return success("Comment posted.");
}

export async function changeTicketPriorityAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_PRIORITY_CHANGE);
  const ticketId = String(formData.get("ticketId") ?? "");
  const parsed = ticketPrioritySchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const ticket = await loadTicketOrFail(user, ticketId);
  if (!ticket) return failure("Ticket not found or outside your access scope.");
  if (ticket.priority === parsed.data.priority) return success("Priority is unchanged.");

  const context = await loadSlaContext();
  const now = new Date();
  const deadlines = deadlinesFor(context, parsed.data.priority, now);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.ticketPriorityHistory.create({
        data: {
          ticketId,
          fromPriority: ticket.priority,
          toPriority: parsed.data.priority,
          changedById: user.id,
          reason: parsed.data.reason,
        },
      });
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: {
          priority: parsed.data.priority,
          slaResolutionDueAt: deadlines.resolutionDueAt,
          ...(ticket.firstResponseAt ? {} : { slaResponseDueAt: deadlines.responseDueAt }),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "TICKET_PRIORITY_CHANGED",
          entityType: "ServiceTicket",
          entityId: ticketId,
          summary: `${ticket.ticketNumber} priority changed from ${ticket.priority} to ${parsed.data.priority}.`,
          before: { priority: ticket.priority } as never,
          after: { priority: parsed.data.priority } as never,
          metadata: { reason: parsed.data.reason } as never,
        },
      });
    });
  } catch (error) {
    return prismaFailure(error);
  }

  await notifyUsers({
    userIds: [...new Set([ticket.requesterId, ticket.assignedToId].filter((value): value is string => Boolean(value)))],
    type: "TICKET_PRIORITY",
    title: `Priority changed to ${parsed.data.priority.toLowerCase()}`,
    body: `${ticket.ticketNumber}: ${parsed.data.reason}`,
    href: ticketLink(ticketId),
    category: "TICKET",
    organisationId: user.organisation?.id,
    email: parsed.data.priority === "CRITICAL",
  });

  revalidatePath(ticketLink(ticketId));
  return success("Priority updated.");
}

export async function escalateTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_ESCALATE);
  const ticketId = String(formData.get("ticketId") ?? "");
  const parsed = ticketEscalateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const ticket = await loadTicketOrFail(user, ticketId);
  if (!ticket) return failure("Ticket not found or outside your access scope.");

  try {
    await prisma.$transaction(async (tx) => {
      await tx.serviceTicket.update({
        where: { id: ticketId },
        data: { isEscalated: true, escalationLevel: ticket.escalationLevel + 1 },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "TICKET_ESCALATED",
          entityType: "ServiceTicket",
          entityId: ticketId,
          summary: `${ticket.ticketNumber} escalated (level ${ticket.escalationLevel + 1}).`,
          metadata: { note: parsed.data.note } as never,
        },
      });
    });
  } catch (error) {
    return prismaFailure(error);
  }

  const managers = await usersWithPermission(PERMISSIONS.TICKET_MANAGE);
  await notifyUsers({
    userIds: managers,
    type: "TICKET_ESCALATED",
    title: "Service request escalated",
    body: `${ticket.ticketNumber}: ${parsed.data.note}`,
    href: ticketLink(ticketId),
    category: "TICKET",
    organisationId: user.organisation?.id,
    email: true,
  });

  revalidatePath(ticketLink(ticketId));
  return success("Ticket escalated.");
}

export async function confirmResolutionAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_FEEDBACK);
  const ticketId = String(formData.get("ticketId") ?? "");
  const parsed = ticketFeedbackSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const ticket = await loadTicketOrFail(user, ticketId);
  if (!ticket) return failure("Ticket not found or outside your access scope.");

  const allowed = ticket.requesterId === user.id || hasPermission(user.permissions, PERMISSIONS.TICKET_MANAGE);
  if (!allowed) return failure("Only the requester can confirm resolution.");
  if (!["RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED"].includes(ticket.status)) {
    return failure("This request is not awaiting resolution confirmation.");
  }
  if (!ticket.resolutionNotes?.trim()) return failure("A ticket cannot be closed without resolution details.");

  const now = new Date();
  const confirmed = await prisma.$transaction(async (tx) => {
    const update = await tx.serviceTicket.updateMany({
      where: { id: ticketId, updatedAt: ticket.updatedAt, status: ticket.status },
      data: {
        status: "CLOSED",
        closedAt: ticket.closedAt ?? now,
        satisfactionRating: parsed.data.rating,
        feedbackComment: parsed.data.comment,
        lastStatusChangedAt: ticket.status === "CLOSED" ? ticket.lastStatusChangedAt : now,
      },
    });
    if (!update.count) return false;
    if (ticket.status !== "CLOSED") {
      await tx.ticketStatusHistory.create({
        data: {
          ticketId,
          fromStatus: ticket.status,
          toStatus: "CLOSED",
          changedById: user.id,
          note: `Resolution confirmed by requester${parsed.data.comment ? `: ${parsed.data.comment}` : "."}`,
        },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: "TICKET_CONFIRMED",
        entityType: "ServiceTicket",
        entityId: ticketId,
        summary: `${ticket.ticketNumber} confirmed with a ${parsed.data.rating}/5 rating.`,
        after: { status: "CLOSED", rating: parsed.data.rating },
      },
    });
    return true;
  });
  if (!confirmed) return failure("The ticket changed. Refresh and try again.");

  if (ticket.assignedToId) {
    await notifyUsers({
      userIds: [ticket.assignedToId],
      type: "TICKET_CLOSED",
      title: "Requester confirmed the resolution",
      body: `${ticket.ticketNumber} was confirmed and closed (${parsed.data.rating}/5).`,
      href: ticketLink(ticketId),
      category: "TICKET",
      organisationId: user.organisation?.id,
    });
  }

  revalidatePath(ticketLink(ticketId));
  revalidatePath("/tickets");
  return success("Thank you for confirming the resolution.");
}

export async function reopenTicketAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow([PERMISSIONS.TICKET_REOPEN, PERMISSIONS.TICKET_MANAGE]);
  const ticketId = String(formData.get("ticketId") ?? "");
  const parsed = ticketReopenSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const ticket = await loadTicketOrFail(user, ticketId);
  if (!ticket) return failure("Ticket not found or outside your access scope.");

  const isRequester = ticket.requesterId === user.id;
  if (!isRequester && !hasPermission(user.permissions, PERMISSIONS.TICKET_MANAGE)) {
    return failure("Only the requester or service-desk management can reopen this request.");
  }
  if (!["RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REJECTED", "CANCELLED"].includes(ticket.status)) {
    return failure("Only resolved, closed or rejected requests can be reopened.");
  }

  const context = await loadSlaContext();
  const now = new Date();
  const deadlines = deadlinesFor(context, ticket.priority, now);

  try {
    await prisma.$transaction(async (tx) => {
      const update = await tx.serviceTicket.updateMany({
        where: { id: ticketId, status: ticket.status, updatedAt: ticket.updatedAt },
        data: {
          status: "REOPENED",
          resolvedAt: null,
          closedAt: null,
          cancelledAt: null,
          onHoldAt: null,
          reopenedCount: ticket.reopenedCount + 1,
          slaResolutionDueAt: deadlines.resolutionDueAt,
          lastStatusChangedAt: now,
        },
      });
      if (!update.count) throw new ApiError(409, "TICKET_CHANGED", "The ticket changed. Refresh and try again.");
      await tx.ticketStatusHistory.create({
        data: {
          ticketId,
          fromStatus: ticket.status as TicketStatus,
          toStatus: "REOPENED",
          changedById: user.id,
          note: parsed.data.reason,
        },
      });
      await tx.ticketComment.create({
        data: {
          ticketId,
          authorId: user.id,
          body: `Reopened: ${parsed.data.reason}`,
          visibility: "PUBLIC",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "TICKET_REOPENED",
          entityType: "ServiceTicket",
          entityId: ticketId,
          summary: `${ticket.ticketNumber} reopened.`,
          metadata: { reason: parsed.data.reason } as never,
        },
      });
    });
  } catch (error) {
    if (error instanceof ApiError) return failure(error.message);
    return prismaFailure(error);
  }

  const recipients = new Set<string>();
  if (ticket.assignedToId) recipients.add(ticket.assignedToId);
  for (const userId of await usersWithPermission(PERMISSIONS.TICKET_ASSIGN)) recipients.add(userId);
  await notifyUsers({
    userIds: [...recipients],
    type: "TICKET_REOPENED",
    title: "Service request reopened",
    body: `${ticket.ticketNumber} was reopened: ${parsed.data.reason}`,
    href: ticketLink(ticketId),
    category: "TICKET",
    organisationId: user.organisation?.id,
    email: true,
  });

  revalidatePath(ticketLink(ticketId));
  revalidatePath("/workspace");
  return success("Ticket reopened.");
}

export async function runSlaSweepAction(): Promise<ActionState> {
  const user = await requirePermissionOrThrow([PERMISSIONS.TICKET_MANAGE, PERMISSIONS.SLA_MANAGE]);
  const now = new Date();
  const tickets = await prisma.serviceTicket.findMany({
    where: {
      status: { in: OPEN_STATUSES as TicketStatus[] },
      slaResolutionDueAt: { lt: now },
      isEscalated: false,
    },
    select: { id: true, ticketNumber: true, title: true, assignedToId: true, requesterId: true },
    take: 200,
  });
  if (tickets.length === 0) return success("No overdue tickets require escalation.");

  await prisma.serviceTicket.updateMany({
    where: { id: { in: tickets.map((ticket) => ticket.id) } },
    data: { isEscalated: true, escalationLevel: { increment: 1 } },
  });
  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      actorName: user.name,
      action: "SLA_SWEEP",
      entityType: "ServiceTicket",
      summary: `SLA sweep escalated ${tickets.length} overdue ticket(s).`,
      metadata: { ticketIds: tickets.map((ticket) => ticket.id) } as never,
    },
  });
  const managers = await usersWithPermission(PERMISSIONS.TICKET_MANAGE);
  await notifyUsers({
    userIds: managers,
    type: "SLA_BREACH",
    title: `${tickets.length} overdue service request(s)`,
    body: `Overdue: ${tickets.slice(0, 5).map((ticket) => ticket.ticketNumber).join(", ")}`,
    href: "/tickets?view=overdue",
    category: "SLA",
    organisationId: user.organisation?.id,
    email: true,
  });
  revalidatePath("/tickets");
  return success(`${tickets.length} overdue ticket(s) escalated.`);
}
