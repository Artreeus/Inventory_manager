import type { Priority, TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth/session";
import { assetScopeWhere, ticketScopeWhere } from "@/lib/auth/guards";
import { OPEN_TICKET_STATUSES, TICKET_STATUSES } from "@/lib/constants";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

function monthKey(date: Date): string {
  const local = new Date(date.getTime() + 6 * 3600_000);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthKeyLabel(key: string): string {
  const [, month] = key.split("-");
  return MONTH_LABELS[Number(month) - 1] ?? key;
}

export async function getDashboardData(user: SessionUser) {
  const assetWhere = assetScopeWhere(user);
  const ticketWhere = ticketScopeWhere(user);
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 86_400_000);
  const sixMonthsAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1));
  const in60Days = new Date(now.getTime() + 60 * 86_400_000);

  const [
    assetStatusGroups,
    ticketStatusGroups,
    assetValue,
    maintenanceSpend,
    recentTickets,
    myAssets,
    myTickets,
    conditionGroups,
    priorityGroups,
    wingAssetGroups,
    wingTicketGroups,
    ticketSample,
    resolvedSample,
    warrantyExpiring,
    categoryGroups,
    technicians,
    queues,
    myAssignments,
  ] = await Promise.all([
    prisma.asset.groupBy({ by: ["status"], where: assetWhere, _count: { _all: true } }),
    prisma.serviceTicket.groupBy({ by: ["status"], where: ticketWhere, _count: { _all: true } }),
    prisma.asset.aggregate({ where: { AND: [assetWhere, { status: { notIn: ["DISPOSED", "RETIRED"] } }] }, _sum: { purchasePrice: true } }),
    prisma.assetMaintenance.aggregate({
      where: { asset: { is: assetWhere } },
      _sum: { cost: true },
    }),
    prisma.serviceTicket.findMany({
      where: ticketWhere,
      orderBy: { submittedAt: "desc" },
      take: 7,
      include: {
        category: { select: { name: true } },
        requester: { select: { name: true } },
        assignedTo: { select: { name: true } },
        asset: { select: { assetTag: true, name: true } },
        wing: { select: { name: true } },
      },
    }),
    prisma.asset.findMany({
      where: { AND: [assetWhere, { currentAssigneeId: user.employee?.id ?? "__none__" }] },
      orderBy: { updatedAt: "desc" },
      take: 6,
      include: { category: { select: { name: true } }, room: { select: { number: true } } },
    }),
    prisma.serviceTicket.findMany({
      where: { AND: [ticketWhere, { OR: [{ requesterId: user.id }, { createdById: user.id }] }] },
      orderBy: { submittedAt: "desc" },
      take: 6,
      include: { category: { select: { name: true } } },
    }),
    prisma.asset.groupBy({ by: ["condition"], where: assetWhere, _count: { _all: true } }),
    prisma.serviceTicket.groupBy({ by: ["priority"], where: ticketWhere, _count: { _all: true } }),
    prisma.asset.groupBy({ by: ["wingId"], where: assetWhere, _count: { _all: true } }),
    prisma.serviceTicket.groupBy({ by: ["wingId"], where: ticketWhere, _count: { _all: true } }),
    prisma.serviceTicket.findMany({
      where: { AND: [ticketWhere, { submittedAt: { gte: sixMonthsAgo } }] },
      select: { submittedAt: true, resolvedAt: true },
    }),
    prisma.serviceTicket.findMany({
      where: {
        AND: [
          ticketWhere,
          { resolvedAt: { gte: ninetyDaysAgo } },
          { slaResolutionDueAt: { not: null } },
        ],
      },
      select: { resolvedAt: true, slaResolutionDueAt: true, resolutionBreached: true },
    }),
    prisma.asset.count({
      where: { AND: [assetWhere, { warrantyEnd: { gte: now, lte: in60Days } }] },
    }),
    prisma.serviceTicket.groupBy({ by: ["categoryId"], where: ticketWhere, _count: { _all: true } }),
    prisma.user.findMany({
      where: { status: "ACTIVE", roles: { some: { role: { key: "TECHNICIAN" } } } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.serviceTicket.findMany({
      where: {
        AND: [
          ticketWhere,
          { assignedToId: user.id },
          { status: { in: OPEN_TICKET_STATUSES as TicketStatus[] } },
        ],
      },
      orderBy: [{ priority: "desc" }, { slaResolutionDueAt: "asc" }],
      take: 8,
      include: {
        category: { select: { name: true } },
        requester: { select: { name: true } },
        wing: { select: { name: true } },
      },
    }),
    prisma.assetAssignment.findMany({
      where: {
        isCurrent: true,
        acknowledgementStatus: "PENDING",
        ...(hasPermission(user.permissions, PERMISSIONS.ASSET_READ) ? {} : { employeeId: user.employee?.id ?? "__none__" }),
      },
      take: 5,
      include: { asset: { select: { id: true, assetTag: true, name: true } } },
    }),
  ]);

  const assetStatus = Object.fromEntries(assetStatusGroups.map((g) => [g.status, g._count._all])) as Record<string, number>;
  const ticketStatus = Object.fromEntries(ticketStatusGroups.map((g) => [g.status, g._count._all])) as Record<string, number>;
  const totalAssets = assetStatusGroups.reduce((sum, g) => sum + g._count._all, 0);
  const totalTickets = ticketStatusGroups.reduce((sum, g) => sum + g._count._all, 0);
  const openTickets = OPEN_TICKET_STATUSES.reduce((sum, status) => sum + (ticketStatus[status] ?? 0), 0);
  const overdueTickets = await prisma.serviceTicket.count({
    where: {
      AND: [
        ticketWhere,
        { status: { in: OPEN_TICKET_STATUSES as TicketStatus[] } },
        { slaResolutionDueAt: { lt: now } },
      ],
    },
  });
  const unassignedTickets = openTickets > 0
    ? await prisma.serviceTicket.count({
        where: {
          AND: [
            ticketWhere,
            { status: { in: ["NEW", "SUBMITTED", "UNDER_REVIEW", "REOPENED"] as TicketStatus[] } },
            { assignedToId: null },
          ],
        },
      })
    : 0;

  const slaMet = resolvedSample.filter((t) => !t.resolutionBreached && t.resolvedAt && t.slaResolutionDueAt && t.resolvedAt <= t.slaResolutionDueAt).length;
  const slaBreached = resolvedSample.length - slaMet;

  let totalResolutionMs = 0;
  const resolvedDurationSample = await prisma.serviceTicket.findMany({
    where: { AND: [ticketWhere, { resolvedAt: { not: null } }] },
    select: { submittedAt: true, resolvedAt: true },
    take: 500,
    orderBy: { resolvedAt: "desc" },
  });
  for (const ticket of resolvedDurationSample) {
    if (ticket.resolvedAt) totalResolutionMs += ticket.resolvedAt.getTime() - ticket.submittedAt.getTime();
  }
  const averageResolutionHours = resolvedDurationSample.length
    ? totalResolutionMs / resolvedDurationSample.length / 3_600_000
    : 0;

  const months: { key: string; submitted: number; resolved: number }[] = [];
  const monthIndex = new Map<string, { submitted: number; resolved: number }>();
  for (let i = 5; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = monthKey(date);
    monthIndex.set(key, { submitted: 0, resolved: 0 });
    months.push({ key, submitted: 0, resolved: 0 });
  }
  for (const ticket of ticketSample) {
    const key = monthKey(ticket.submittedAt);
    const bucket = monthIndex.get(key);
    if (bucket) bucket.submitted += 1;
  }
  for (const ticket of ticketSample) {
    if (!ticket.resolvedAt) continue;
    const bucket = monthIndex.get(monthKey(ticket.resolvedAt));
    if (bucket) bucket.resolved += 1;
  }
  const trend = months.map((m) => ({ ...m, ...(monthIndex.get(m.key) ?? {}), label: monthKeyLabel(m.key) }));

  const wingIds = [...new Set([...wingAssetGroups.map((g) => g.wingId), ...wingTicketGroups.map((g) => g.wingId)].filter(Boolean))] as string[];
  const wings = wingIds.length
    ? await prisma.wing.findMany({ where: { id: { in: wingIds } }, select: { id: true, name: true } })
    : [];
  const wingName = new Map(wings.map((w) => [w.id, w.name]));
  const assetByWing = wingAssetGroups
    .map((g) => ({ name: g.wingId ? (wingName.get(g.wingId) ?? "Unassigned") : "Unassigned", count: g._count._all }))
    .sort((a, b) => b.count - a.count);
  const demandByWing = wingTicketGroups
    .map((g) => ({ name: g.wingId ? (wingName.get(g.wingId) ?? "Unassigned") : "Unassigned", count: g._count._all }))
    .sort((a, b) => b.count - a.count);

  const categories = categoryGroups.length
    ? await prisma.serviceCategory.findMany({
        where: { id: { in: categoryGroups.map((g) => g.categoryId) } },
        select: { id: true, name: true },
      })
    : [];
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const byCategory = categoryGroups
    .map((g) => ({ name: categoryName.get(g.categoryId) ?? "Other", count: g._count._all }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const workload = await Promise.all(
    technicians.map(async (technician) => {
      const [open, resolved] = await Promise.all([
        prisma.serviceTicket.count({
          where: { AND: [ticketWhere, { assignedToId: technician.id, status: { in: OPEN_TICKET_STATUSES as TicketStatus[] } }] },
        }),
        prisma.serviceTicket.count({
          where: { AND: [ticketWhere, { assignedToId: technician.id, resolvedAt: { gte: thirtyDaysAgo } }] },
        }),
      ]);
      return { id: technician.id, name: technician.name, open, resolved };
    }),
  );

  const statusBreakdown = TICKET_STATUSES.map((status) => ({
    status,
    count: ticketStatus[status] ?? 0,
  })).filter((row) => row.count > 0);

  return {
    scope: {
      isEmployeeOnly: !hasPermission(user.permissions, [PERMISSIONS.TICKET_READ_ALL, PERMISSIONS.TICKET_READ_WING, PERMISSIONS.TICKET_READ_ASSIGNED]),
      isTechnician: hasPermission(user.permissions, PERMISSIONS.TICKET_READ_ASSIGNED) && !hasPermission(user.permissions, PERMISSIONS.TICKET_READ_ALL),
      isManagement: hasPermission(user.permissions, PERMISSIONS.DASHBOARD_MANAGEMENT),
      canSeeAssets: hasPermission(user.permissions, PERMISSIONS.ASSET_READ),
    },
    metrics: {
      totalAssets,
      assignedAssets: (assetStatus.ASSIGNED ?? 0) + (assetStatus.IN_USE ?? 0),
      availableAssets: assetStatus.AVAILABLE ?? 0,
      faultyAssets: assetStatus.FAULTY ?? 0,
      maintenanceAssets: assetStatus.UNDER_MAINTENANCE ?? 0,
      retiredAssets: (assetStatus.RETIRED ?? 0) + (assetStatus.DISPOSED ?? 0),
      totalTickets,
      openTickets,
      newTickets: (ticketStatus.NEW ?? 0) + (ticketStatus.SUBMITTED ?? 0) + (ticketStatus.UNDER_REVIEW ?? 0),
      unassignedTickets,
      inProgress: (ticketStatus.IN_PROGRESS ?? 0) + (ticketStatus.ASSIGNED ?? 0) + (ticketStatus.ACCEPTED ?? 0),
      overdueTickets,
      resolvedTickets: (ticketStatus.RESOLVED ?? 0) + (ticketStatus.EMPLOYEE_CONFIRMATION ?? 0),
      closedTickets: ticketStatus.CLOSED ?? 0,
      reopenedTickets: ticketStatus.REOPENED ?? 0,
      onHoldTickets: ticketStatus.ON_HOLD ?? 0,
      slaCompliance: resolvedSample.length ? Math.round((slaMet / resolvedSample.length) * 100) : null,
      slaMet,
      slaBreached,
      avgResolutionHours: Number.isFinite(averageResolutionHours) ? Math.round(averageResolutionHours * 10) / 10 : 0,
      assetValue: Number(assetValue._sum.purchasePrice ?? 0),
      maintenanceSpend: Number(maintenanceSpend._sum.cost ?? 0),
      warrantyExpiring,
      activeTechnicians: technicians.length,
      myAssets: hasPermission(user.permissions, [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING]) ? myAssets.length : totalAssets,
      myTickets: hasPermission(user.permissions, [PERMISSIONS.TICKET_READ_ALL, PERMISSIONS.TICKET_READ_WING, PERMISSIONS.TICKET_READ_ASSIGNED])
        ? myTickets.length
        : totalTickets,
      myOpenTickets: hasPermission(user.permissions, [PERMISSIONS.TICKET_READ_ALL, PERMISSIONS.TICKET_READ_WING, PERMISSIONS.TICKET_READ_ASSIGNED])
        ? myTickets.filter((t) => OPEN_TICKET_STATUSES.includes(t.status)).length
        : openTickets,
      myPendingConfirmation: ticketStatus.EMPLOYEE_CONFIRMATION ?? 0,
      myResolvedTickets: (ticketStatus.RESOLVED ?? 0) + (ticketStatus.CLOSED ?? 0),
    },
    trend,
    byCategory,
    byPriority: (["CRITICAL", "HIGH", "NORMAL", "LOW"] as Priority[]).map((priority) => ({
      priority,
      count: priorityGroups.find((g) => g.priority === priority)?._count._all ?? 0,
    })),
    assetByWing,
    demandByWing,
    conditionBreakdown: conditionGroups.map((g) => ({ condition: g.condition, count: g._count._all })),
    statusBreakdown,
    workload,
    recentTickets,
    myAssets,
    myTickets,
    tickets: queues,
    pendingAcknowledgements: hasPermission(user.permissions, PERMISSIONS.ASSET_ACKNOWLEDGE) ? myAssignments : [],
  };
}
