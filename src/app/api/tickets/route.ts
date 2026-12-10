import type { Priority } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, created, handleApiError, metaFor, ok, parseJson } from "@/lib/api";
import { ticketCreateSchema } from "@/lib/validation";
import { generateTicketNumber } from "@/lib/identifiers";
import { ticketSubmissionReferences } from "@/server/services/ticket-submission";
import { deadlinesFor, listTickets, loadSlaContext } from "@/server/services/tickets";
import { notifyUsers, usersWithPermission } from "@/lib/notifications";
import { toDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow([
      PERMISSIONS.TICKET_READ_OWN,
      PERMISSIONS.TICKET_READ_ALL,
      PERMISSIONS.TICKET_READ_WING,
      PERMISSIONS.TICKET_READ_ASSIGNED,
    ]);
    const url = new URL(request.url);
    const data = await listTickets(user, {
      view: url.searchParams.get("view") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      priority: url.searchParams.get("priority") ?? undefined,
      categoryId: url.searchParams.get("categoryId") ?? undefined,
      wingId: url.searchParams.get("wingId") ?? undefined,
      technicianId: url.searchParams.get("technicianId") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
      page: url.searchParams.get("page") ?? undefined,
      pageSize: url.searchParams.get("pageSize") ?? undefined,
    });
    return ok(data.items, metaFor(data.total, data.page, data.pageSize));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.TICKET_CREATE);
    const input = await parseJson(request, ticketCreateSchema);

    const { category, requester, asset, location, prefix } = await ticketSubmissionReferences(user, input);
    const context = await loadSlaContext();
    const deadlines = deadlinesFor(context, input.priority as Priority, new Date());

    const ticket = await prisma.$transaction(async (tx) => {
      const ticketNumber = await generateTicketNumber(tx, prefix);
      const record = await tx.serviceTicket.create({
        data: {
          ticketNumber,
          title: input.title,
          description: input.description,
          categoryId: category.id,
          assetId: asset?.id ?? null,
          requesterId: requester.id,
          createdById: user.id,
          ...location,
          contactPhone: input.contactPhone,
          contactEmail: input.contactEmail,
          preferredVisitAt: toDate(input.preferredVisitAt),
          priority: input.priority,
          status: "SUBMITTED",
          slaResponseDueAt: deadlines.responseDueAt,
          slaResolutionDueAt: deadlines.resolutionDueAt,
        },
      });
      await tx.ticketStatusHistory.create({
        data: { ticketId: record.id, fromStatus: null, toStatus: "SUBMITTED", changedById: user.id, note: "Submitted via API." },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "TICKET_CREATED",
          entityType: "ServiceTicket",
          entityId: record.id,
          summary: `Submitted request ${record.ticketNumber} via API.`,
        },
      });
      return record;
    });

    const recipients = await usersWithPermission(PERMISSIONS.TICKET_ASSIGN);
    await notifyUsers({
      userIds: recipients,
      type: "TICKET_CREATED",
      title: `New ${input.priority.toLowerCase()} priority request`,
      body: `${user.name} submitted ${ticket.ticketNumber}: ${ticket.title}`,
      href: `/tickets/${ticket.id}`,
      category: "TICKET",
      organisationId: user.organisation?.id,
    });

    return created(ticket);
  } catch (error) {
    return handleApiError(error);
  }
}
