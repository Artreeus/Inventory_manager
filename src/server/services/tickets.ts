import { pageFrom } from "@/lib/pagination";
import { Priority, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth/session";
import { assetScopeWhere, employeeScopeWhere, ticketScopeWhere } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import {
  OPEN_TICKET_STATUSES,
  TICKET_STATUSES,
  type TicketStatusValue,
} from "@/lib/constants";
import { DEFAULT_SLA_MINUTES, parseWorkHoursSetting, calculateSlaDeadlines, type WorkHours } from "@/lib/sla";

export type TicketSearchParams = {
  q?: string;
  status?: string;
  priority?: string;
  categoryId?: string;
  wingId?: string;
  departmentId?: string;
  technicianId?: string;
  requesterId?: string;
  view?: string;
  from?: string;
  to?: string;
  page?: string;
  pageSize?: string;
  sort?: string;
  dir?: string;
};

const LIKE = (q: string) => ({ contains: q, mode: "insensitive" as const });

export function ticketWhereFrom(user: SessionUser, params: TicketSearchParams): Prisma.ServiceTicketWhereInput {
  const filters: Prisma.ServiceTicketWhereInput[] = [ticketScopeWhere(user)];
  if (params.q?.trim()) {
    const q = params.q.trim();
    filters.push({
      OR: [
        { ticketNumber: LIKE(q) },
        { title: LIKE(q) },
        { description: LIKE(q) },
        { requester: { is: { name: LIKE(q) } } },
      ],
    });
  }
  if (params.status && TICKET_STATUSES.includes(params.status as TicketStatusValue)) {
    filters.push({ status: params.status as never });
  }
  if (params.priority && Object.values(Priority).includes(params.priority as Priority)) filters.push({ priority: params.priority as Priority });
  if (params.categoryId) filters.push({ categoryId: params.categoryId });
  if (params.wingId) filters.push({ wingId: params.wingId });
  if (params.departmentId) filters.push({ departmentId: params.departmentId });
  if (params.technicianId) filters.push({ assignedToId: params.technicianId });
  if (params.requesterId) filters.push({ requesterId: params.requesterId });
  if (params.from) {
    const from = new Date(params.from);
    if (!Number.isNaN(from.getTime())) filters.push({ submittedAt: { gte: from } });
  }
  if (params.to) {
    const to = new Date(params.to);
    if (!Number.isNaN(to.getTime())) filters.push({ submittedAt: { lte: new Date(to.getTime() + 86_399_999) } });
  }

  const view = params.view;
  const now = new Date();
  if (view === "new") filters.push({ status: { in: ["NEW", "SUBMITTED"] } });
  if (view === "unassigned") filters.push({ status: { in: OPEN_TICKET_STATUSES as never } }, { assignedToId: null });
  if (view === "assigned") filters.push({ assignedToId: { not: null } });
  if (view === "in_progress") filters.push({ status: { in: ["ASSIGNED", "ACCEPTED", "IN_PROGRESS"] } });
  if (view === "on_hold") filters.push({ status: "ON_HOLD" });
  if (view === "overdue") {
    filters.push({ status: { in: OPEN_TICKET_STATUSES as never } }, { slaResolutionDueAt: { lt: now } });
  }
  if (view === "resolved") filters.push({ status: { in: ["RESOLVED", "EMPLOYEE_CONFIRMATION"] } });
  if (view === "closed") filters.push({ status: "CLOSED" });
  if (view === "reopened") filters.push({ status: "REOPENED" });

  return { AND: filters };
}

const SORT_KEYS = new Set(["submittedAt", "updatedAt", "priority", "ticketNumber", "slaResolutionDueAt", "status"]);

export async function listTickets(user: SessionUser, params: TicketSearchParams) {
  const { page, pageSize } = pageFrom(params.page, params.pageSize);
  const where = ticketWhereFrom(user, params);
  const sortKey = params.sort && SORT_KEYS.has(params.sort) ? params.sort : "submittedAt";
  const orderBy = { [sortKey]: params.dir === "asc" ? "asc" : "desc" } as Prisma.ServiceTicketOrderByWithRelationInput;

  // Tab counts ignore status/view so each tab shows the total it would reveal.
  const countParams: TicketSearchParams = { ...params };
  delete countParams.status;
  delete countParams.view;
  const baseWhere = ticketWhereFrom(user, countParams);

  const [items, total, statusGroups, unassigned, overdue] = await Promise.all([
    prisma.serviceTicket.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true } },
        assignedTo: { select: { id: true, name: true } },
        wing: { select: { id: true, name: true } },
        room: { select: { number: true } },
        asset: { select: { id: true, assetTag: true, name: true } },
      },
    }),
    prisma.serviceTicket.count({ where }),
    prisma.serviceTicket.groupBy({ by: ["status"], where: baseWhere, _count: { _all: true } }),
    prisma.serviceTicket.count({
      where: { AND: [baseWhere, { status: { in: OPEN_TICKET_STATUSES as never } }, { assignedToId: null }] },
    }),
    prisma.serviceTicket.count({
      where: {
        AND: [
          baseWhere,
          { status: { in: OPEN_TICKET_STATUSES as never } },
          { slaResolutionDueAt: { lt: new Date() } },
        ],
      },
    }),
  ]);

  const statusCounts = Object.fromEntries(statusGroups.map((group) => [group.status, group._count._all])) as Record<string, number>;

  return {
    items,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    statusCounts,
    unassigned,
    overdue,
  };
}

export function canSeeInternalNotes(user: SessionUser) {
  return hasPermission(user.permissions, [PERMISSIONS.TICKET_COMMENT_INTERNAL, PERMISSIONS.TICKET_MANAGE]);
}

export async function getTicket(user: SessionUser, id: string) {
  const ticket = await prisma.serviceTicket.findFirst({
    where: { AND: [{ id }, ticketScopeWhere(user)] },
    include: {
      category: true,
      asset: {
        select: {
          id: true,
          assetTag: true,
          name: true,
          status: true,
          condition: true,
          room: { select: { number: true } },
        },
      },
      requester: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          employeeProfile: {
            select: {
              id: true,
              employeeCode: true,
              jobTitle: true,
              wing: { select: { id: true, name: true } },
              department: { select: { id: true, name: true } },
              room: { select: { id: true, number: true } },
            },
          },
        },
      },
      createdBy: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      wing: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
      room: { select: { id: true, name: true, number: true } },
      assignments: {
        orderBy: { assignedAt: "desc" },
        include: {
          technician: { select: { id: true, name: true } },
          assignedBy: { select: { name: true } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        where: canSeeInternalNotes(user) ? undefined : { visibility: "PUBLIC" },
        include: {
          author: { select: { id: true, name: true, roles: { include: { role: { select: { key: true } } } } } },
          attachments: { select: { id: true, name: true, mimeType: true, size: true } },
        },
      },
      attachments: { orderBy: { createdAt: "desc" }, include: { uploadedBy: { select: { name: true } } } },
      statusHistory: {
        orderBy: { createdAt: "asc" },
        include: { changedBy: { select: { name: true } } },
      },
      priorityHistory: {
        orderBy: { createdAt: "asc" },
        include: { changedBy: { select: { name: true } } },
      },
    },
  });
  return ticket;
}

export async function getTicketLookups(user: SessionUser) {
  const canForOthers = hasPermission(user.permissions, PERMISSIONS.TICKET_CREATE_FOR_OTHERS);
  const [categories, technicians, requesters, assets] = await Promise.all([
    prisma.serviceCategory.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.user.findMany({
      where: {
        status: "ACTIVE",
        roles: { some: { role: { key: { in: ["TECHNICIAN", "ICT_ADMIN", "SUPER_ADMIN"] } } } },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, roles: { include: { role: { select: { key: true } } } } },
    }),
    canForOthers
      ? prisma.employeeProfile.findMany({
          where: { isActive: true, ...employeeScopeWhere(user) },
          orderBy: { employeeCode: "asc" },
          take: 500,
          include: { user: { select: { name: true, email: true } }, department: { select: { name: true } }, wing: { select: { name: true } } },
        })
      : Promise.resolve([]),
    prisma.asset.findMany({
      where: { AND: [{ status: { notIn: ["DISPOSED", "RETIRED"] } }, assetScopeWhere(user)] },
      orderBy: { assetTag: "asc" },
      take: 500,
      select: { id: true, assetTag: true, name: true, room: { select: { number: true } } },
    }),
  ]);
  return { categories, technicians, requesters, assets, canForOthers };
}

export type SlaContext = {
  hours: WorkHours;
  holidays: Set<string>;
  targets: Map<Priority, { response: number; resolution: number }>;
};

export async function loadSlaContext(): Promise<SlaContext> {
  const [workHoursSetting, configurations, holidays] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { key: "working_hours" } }),
    prisma.sLAConfiguration.findMany({ where: { isActive: true } }),
    prisma.holiday.findMany({ select: { date: true, recurring: true } }),
  ]);
  const targets = new Map<Priority, { response: number; resolution: number }>();
  for (const configuration of configurations) {
    targets.set(configuration.priority, {
      response: configuration.responseMinutes,
      resolution: configuration.resolutionMinutes,
    });
  }
  const currentYear = new Date().getUTCFullYear();
  const holidayKeys = new Set(
    holidays.map((holiday) => {
      const date = holiday.date;
      const key = recurringDateKey(holiday.recurring, date, currentYear);
      return key;
    }),
  );
  return {
    hours: parseWorkHoursSetting(workHoursSetting?.value),
    holidays: holidayKeys,
    targets,
  };
}

function recurringDateKey(recurring: boolean, date: Date, year: number) {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${recurring ? year : date.getUTCFullYear()}-${month}-${day}`;
}

export function deadlinesFor(context: SlaContext, priority: Priority, start = new Date()) {
  const target = context.targets.get(priority) ?? DEFAULT_SLA_MINUTES[priority];
  return calculateSlaDeadlines({
    start,
    priority,
    responseMinutes: target.response,
    resolutionMinutes: target.resolution,
    hours: context.hours,
    holidays: context.holidays,
  });
}

export async function getWorkspaceData(user: SessionUser) {
  const now = new Date();
  const [queue, upcoming, completed, counts] = await Promise.all([
    prisma.serviceTicket.findMany({
      where: {
        AND: [
          ticketScopeWhere(user),
          { assignedToId: user.id },
          { status: { in: OPEN_TICKET_STATUSES as never } },
        ],
      },
      orderBy: [{ slaResolutionDueAt: "asc" }, { priority: "desc" }],
      take: 50,
      include: {
        category: { select: { name: true } },
        requester: { select: { name: true } },
        wing: { select: { name: true } },
        asset: { select: { assetTag: true } },
      },
    }),
    prisma.serviceTicket.findMany({
      where: {
        AND: [
          ticketScopeWhere(user),
          { assignedToId: user.id },
          { status: { in: OPEN_TICKET_STATUSES as never } },
          { slaResolutionDueAt: { gte: now, lte: new Date(now.getTime() + 24 * 3_600_000) } },
        ],
      },
      orderBy: { slaResolutionDueAt: "asc" },
      take: 5,
      include: { category: { select: { name: true } }, requester: { select: { name: true } } },
    }),
    prisma.serviceTicket.findMany({
      where: { assignedToId: user.id, resolvedAt: { gte: new Date(now.getTime() - 7 * 86_400_000) } },
      orderBy: { resolvedAt: "desc" },
      take: 8,
      include: { category: { select: { name: true } }, requester: { select: { name: true } } },
    }),
    prisma.serviceTicket.groupBy({
      by: ["status"],
      where: { assignedToId: user.id, status: { in: OPEN_TICKET_STATUSES as never } },
      _count: { _all: true },
    }),
  ]);
  return { queue, upcoming, completed, counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Record<string, number> };
}
