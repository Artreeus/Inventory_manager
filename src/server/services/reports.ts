import { AssetStatus, Priority, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth/session";
import { assetScopeWhere, ticketScopeWhere } from "@/lib/auth/guards";
import { OPEN_TICKET_STATUSES } from "@/lib/constants";
import type { ExportColumn } from "@/lib/export";

export const ASSET_REPORT_TYPES = [
  "register",
  "wing",
  "department",
  "room",
  "employee",
  "category",
  "faulty",
  "maintenance",
  "warranty",
  "transfers",
  "retired",
] as const;
export type AssetReportType = (typeof ASSET_REPORT_TYPES)[number];

export const SERVICE_REPORT_TYPES = [
  "all",
  "pending",
  "completed",
  "overdue",
  "technician",
  "wing",
  "category",
  "priority",
  "response",
  "resolution",
  "sla",
] as const;
export type ServiceReportType = (typeof SERVICE_REPORT_TYPES)[number];

export type ReportFilterParams = {
  type?: string;
  wingId?: string;
  categoryId?: string;
  technicianId?: string;
  status?: string;
  priority?: string;
  from?: string;
  to?: string;
};

export type ReportRow = Record<string, string | number>;
export const REPORT_DISPLAY_LIMIT = 1000;

export type GeneratedReport = {
  title: string;
  columns: ExportColumn<ReportRow>[];
  rows: ReportRow[];
  chart: { label: string; value: number }[];
  summary: { label: string; value: string | number }[];
};

function dateRangeFilter(from?: string, to?: string) {
  const gte = from && !Number.isNaN(Date.parse(from)) ? new Date(from) : undefined;
  const lte = to && !Number.isNaN(Date.parse(to)) ? new Date(new Date(to).setUTCHours(23, 59, 59, 999)) : undefined;
  if (!gte && !lte) return undefined;
  return { ...(gte ? { gte } : {}), ...(lte ? { lte } : {}) };
}

function isoDate(d: Date | null | undefined) {
  return d ? d.toISOString().slice(0, 10) : "—";
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

export async function getAssetReportData(user: SessionUser, params: ReportFilterParams): Promise<GeneratedReport> {
  const reportType: AssetReportType = ASSET_REPORT_TYPES.includes(params.type as AssetReportType)
    ? (params.type as AssetReportType)
    : "register";
  const scope = assetScopeWhere(user);
  const filters: Prisma.AssetWhereInput[] = [scope];
  if (params.wingId) filters.push({ wingId: params.wingId });
  if (params.categoryId) filters.push({ categoryId: params.categoryId });
  if (params.status && Object.values(AssetStatus).includes(params.status as AssetStatus)) filters.push({ status: params.status as AssetStatus });
  const createdRange = dateRangeFilter(params.from, params.to);

  if (reportType === "maintenance") {
    const mFilters: Prisma.AssetMaintenanceWhereInput[] = [{ asset: { is: { AND: filters } } }];
    if (createdRange) mFilters.push({ maintenanceDate: createdRange });
    const records = await prisma.assetMaintenance.findMany({
      where: { AND: mFilters },
      orderBy: { maintenanceDate: "desc" },
      include: {
        asset: { select: { assetTag: true, name: true, wing: { select: { name: true } } } },
        technician: { select: { name: true } },
      },
    });
    const totalCost = records.reduce((sum, r) => sum + Number(r.cost ?? 0), 0);
    const totalDowntime = records.reduce((sum, r) => sum + Number(r.downtimeHours ?? 0), 0);
    const byType = new Map<string, number>();
    for (const r of records) byType.set(r.type, (byType.get(r.type) ?? 0) + 1);
    return {
      title: "Maintenance report",
      columns: [
        { key: "assetTag", label: "Asset ID" },
        { key: "assetName", label: "Asset" },
        { key: "wing", label: "Wing" },
        { key: "type", label: "Type" },
        { key: "date", label: "Date" },
        { key: "technician", label: "Technician / Provider" },
        { key: "cost", label: "Cost (BDT)" },
        { key: "downtime", label: "Downtime (h)" },
        { key: "status", label: "Status" },
      ],
      rows: records.map((r) => ({
        assetTag: r.asset.assetTag,
        assetName: r.asset.name,
        wing: r.asset.wing?.name ?? "—",
        type: r.type,
        date: isoDate(r.maintenanceDate),
        technician: r.technician?.name ?? r.serviceProvider ?? "—",
        cost: Number(r.cost ?? 0),
        downtime: Number(r.downtimeHours ?? 0),
        status: r.status,
      })),
      chart: [...byType.entries()].map(([label, value]) => ({ label, value })),
      summary: [
        { label: "Records", value: records.length },
        { label: "Total cost (BDT)", value: Math.round(totalCost) },
        { label: "Total downtime (h)", value: round1(totalDowntime) },
      ],
    };
  }

  if (reportType === "transfers") {
    const tFilters: Prisma.AssetTransferWhereInput[] = [{ asset: { is: { AND: filters } } }];
    if (createdRange) tFilters.push({ requestedAt: createdRange });
    const transfers = await prisma.assetTransfer.findMany({
      where: { AND: tFilters },
      orderBy: { requestedAt: "desc" },
      include: {
        asset: { select: { assetTag: true, name: true } },
        fromWing: { select: { name: true } },
        toWing: { select: { name: true } },
        fromEmployee: { include: { user: { select: { name: true } } } },
        toEmployee: { include: { user: { select: { name: true } } } },
        requestedBy: { select: { name: true } },
        approvedBy: { select: { name: true } },
      },
    });
    const byStatus = new Map<string, number>();
    for (const tr of transfers) byStatus.set(tr.status, (byStatus.get(tr.status) ?? 0) + 1);
    return {
      title: "Asset transfer report",
      columns: [
        { key: "assetTag", label: "Asset ID" },
        { key: "assetName", label: "Asset" },
        { key: "from", label: "From" },
        { key: "to", label: "To" },
        { key: "status", label: "Status" },
        { key: "requestedBy", label: "Requested by" },
        { key: "approvedBy", label: "Approved by" },
        { key: "date", label: "Requested" },
      ],
      rows: transfers.map((tr) => ({
        assetTag: tr.asset.assetTag,
        assetName: tr.asset.name,
        from: [tr.fromWing?.name, tr.fromEmployee?.user.name].filter(Boolean).join(" · ") || "—",
        to: [tr.toWing?.name, tr.toEmployee?.user.name].filter(Boolean).join(" · ") || "—",
        status: tr.status,
        requestedBy: tr.requestedBy.name,
        approvedBy: tr.approvedBy?.name ?? "—",
        date: isoDate(tr.requestedAt),
      })),
      chart: [...byStatus.entries()].map(([label, value]) => ({ label, value })),
      summary: [
        { label: "Transfers", value: transfers.length },
        { label: "Completed", value: byStatus.get("COMPLETED") ?? 0 },
        { label: "Pending", value: byStatus.get("PENDING") ?? 0 },
      ],
    };
  }

  if (reportType === "faulty") filters.push({ status: { in: ["FAULTY", "UNDER_MAINTENANCE"] } });
  if (reportType === "retired") filters.push({ status: { in: ["RETIRED", "DISPOSED"] } });
  if (reportType === "warranty") {
    const horizon = new Date(Date.now() + 90 * 86_400_000);
    filters.push({ warrantyEnd: { lte: horizon } });
  }
  if (reportType === "employee") filters.push({ currentAssigneeId: { not: null } });

  if (createdRange) filters.push({ purchaseDate: createdRange });
  const assets = await prisma.asset.findMany({
    where: { AND: filters },
    orderBy: [{ wing: { sortOrder: "asc" } }, { assetTag: "asc" }],
    include: {
      category: { select: { name: true } },
      wing: { select: { name: true } },
      department: { select: { name: true } },
      room: { select: { number: true, name: true } },
      currentAssignee: { select: { employeeCode: true, user: { select: { name: true } } } },
    },
  });

  if (["wing", "department", "room", "category"].includes(reportType)) {
    const groups = new Map<string, { count: number; assigned: number; faulty: number; value: number }>();
    for (const a of assets) {
      const key =
        reportType === "wing"
          ? a.wing?.name ?? "Unassigned"
          : reportType === "department"
            ? `${a.wing?.name ?? "—"} · ${a.department?.name ?? "Unassigned"}`
            : reportType === "room"
              ? `${a.wing?.name ?? "—"} · ${a.room ? `${a.room.number} ${a.room.name}` : "Unassigned"}`
              : a.category.name;
      const cur = groups.get(key) ?? { count: 0, assigned: 0, faulty: 0, value: 0 };
      cur.count += 1;
      if (a.status === "ASSIGNED" || a.status === "IN_USE") cur.assigned += 1;
      if (a.status === "FAULTY" || a.status === "UNDER_MAINTENANCE") cur.faulty += 1;
      cur.value += Number(a.purchasePrice ?? 0);
      groups.set(key, cur);
    }
    const rows = [...groups.entries()].map(([unit, stats]) => ({
      unit,
      total: stats.count,
      assigned: stats.assigned,
      faulty: stats.faulty,
      value: Math.round(stats.value),
    }));
    const totalValue = rows.reduce((s, r) => s + Number(r.value), 0);
    return {
      title: `${reportType.charAt(0).toUpperCase() + reportType.slice(1)}-wise asset inventory`,
      columns: [
        { key: "unit", label: "Group" },
        { key: "total", label: "Total assets" },
        { key: "assigned", label: "Assigned / In use" },
        { key: "faulty", label: "Faulty / Maintenance" },
        { key: "value", label: "Valuation (BDT)" },
      ],
      rows,
      chart: rows.slice(0, 10).map((r) => ({ label: String(r.unit), value: Number(r.total) })),
      summary: [
        { label: "Groups", value: rows.length },
        { label: "Assets", value: assets.length },
        { label: "Total value (BDT)", value: totalValue },
      ],
    };
  }

  const totalValue = assets.reduce((sum, a) => sum + Number(a.purchasePrice ?? 0), 0);
  const byStatus = new Map<string, number>();
  for (const a of assets) byStatus.set(a.status, (byStatus.get(a.status) ?? 0) + 1);

  return {
    title:
      reportType === "faulty"
        ? "Faulty & maintenance assets"
        : reportType === "warranty"
          ? "Warranty expiration report"
          : reportType === "retired"
            ? "Retired & disposed assets"
            : reportType === "employee"
              ? "Employee-wise assigned assets"
              : "Complete asset register",
    columns: [
      { key: "assetTag", label: "Asset ID" },
      { key: "name", label: "Name" },
      { key: "category", label: "Category" },
      { key: "brandModel", label: "Brand / Model" },
      { key: "serialNumber", label: "Serial" },
      { key: "wing", label: "Wing" },
      { key: "department", label: "Department" },
      { key: "room", label: "Room" },
      { key: "assignee", label: "Assigned to" },
      { key: "status", label: "Status" },
      { key: "condition", label: "Condition" },
      { key: "warrantyEnd", label: "Warranty end" },
      { key: "price", label: "Price (BDT)" },
    ],
    rows: assets.map((a) => ({
      assetTag: a.assetTag,
      name: a.name,
      category: a.category.name,
      brandModel: [a.brand, a.model].filter(Boolean).join(" ") || "—",
      serialNumber: a.serialNumber ?? "—",
      wing: a.wing?.name ?? "—",
      department: a.department?.name ?? "—",
      room: a.room ? `${a.room.number}` : "—",
      assignee: a.currentAssignee ? `${a.currentAssignee.user.name} (${a.currentAssignee.employeeCode})` : "—",
      status: a.status,
      condition: a.condition,
      warrantyEnd: isoDate(a.warrantyEnd),
      price: Number(a.purchasePrice ?? 0),
    })),
    chart: [...byStatus.entries()].map(([label, value]) => ({ label, value })),
    summary: [
      { label: "Assets", value: assets.length },
      { label: "Valuation (BDT)", value: Math.round(totalValue) },
      { label: "Assigned", value: (byStatus.get("ASSIGNED") ?? 0) + (byStatus.get("IN_USE") ?? 0) },
    ],
  };
}

export async function getServiceReportData(user: SessionUser, params: ReportFilterParams): Promise<GeneratedReport> {
  const reportType: ServiceReportType = SERVICE_REPORT_TYPES.includes(params.type as ServiceReportType)
    ? (params.type as ServiceReportType)
    : "all";

  const scope = ticketScopeWhere(user);
  const filters: Prisma.ServiceTicketWhereInput[] = [scope];
  if (params.wingId) filters.push({ wingId: params.wingId });
  if (params.categoryId) filters.push({ categoryId: params.categoryId });
  if (params.technicianId) filters.push({ assignedToId: params.technicianId });
  if (params.priority && Object.values(Priority).includes(params.priority as Priority)) filters.push({ priority: params.priority as Priority });
  const submittedRange = dateRangeFilter(params.from, params.to);
  if (submittedRange) filters.push({ submittedAt: submittedRange });

  if (reportType === "pending") filters.push({ status: { in: OPEN_TICKET_STATUSES } });
  if (reportType === "completed") filters.push({ status: { in: ["RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED"] } });
  if (reportType === "overdue") {
    filters.push({
      OR: [
        { resolutionBreached: true },
        { AND: [{ status: { in: OPEN_TICKET_STATUSES } }, { slaResolutionDueAt: { lt: new Date() } }] },
      ],
    });
  }

  const tickets = await prisma.serviceTicket.findMany({
    where: { AND: filters },
    orderBy: { submittedAt: "desc" },
    include: {
      category: { select: { name: true } },
      wing: { select: { name: true } },
      department: { select: { name: true } },
      requester: { select: { name: true } },
      assignedTo: { select: { id: true, name: true } },
    },
  });

  const resolvedTickets = tickets.filter((t) => t.resolvedAt);
  const avgResHours = resolvedTickets.length
    ? round1(
        resolvedTickets.reduce((s, t) => s + (t.resolvedAt!.getTime() - t.submittedAt.getTime()) / 3_600_000, 0) /
          resolvedTickets.length,
      )
    : 0;
  const respondedTickets = tickets.filter((t) => t.firstResponseAt);
  const avgRespMins = respondedTickets.length
    ? Math.round(
        respondedTickets.reduce((s, t) => s + (t.firstResponseAt!.getTime() - t.submittedAt.getTime()) / 60_000, 0) /
          respondedTickets.length,
      )
    : 0;
  const breachedCount = tickets.filter((t) => t.resolutionBreached || (OPEN_TICKET_STATUSES.includes(t.status) && t.slaResolutionDueAt && t.slaResolutionDueAt < new Date())).length;
  const slaRate = resolvedTickets.length
    ? Math.round(
        (resolvedTickets.filter((t) => !t.resolutionBreached && (!t.slaResolutionDueAt || t.resolvedAt! <= t.slaResolutionDueAt)).length /
          resolvedTickets.length) *
          100,
      )
    : 100;

  if (reportType === "technician") {
    const map = new Map<
      string,
      { name: string; assigned: number; resolved: number; open: number; breached: number; totalResHours: number; ratingSum: number; ratingCount: number }
    >();
    for (const t of tickets) {
      if (!t.assignedTo) continue;
      const cur = map.get(t.assignedTo.id) ?? {
        name: t.assignedTo.name,
        assigned: 0,
        resolved: 0,
        open: 0,
        breached: 0,
        totalResHours: 0,
        ratingSum: 0,
        ratingCount: 0,
      };
      cur.assigned += 1;
      if (t.resolvedAt) {
        cur.resolved += 1;
        cur.totalResHours += (t.resolvedAt.getTime() - t.submittedAt.getTime()) / 3_600_000;
      } else if (OPEN_TICKET_STATUSES.includes(t.status)) {
        cur.open += 1;
      }
      if (t.resolutionBreached) cur.breached += 1;
      if (t.satisfactionRating) {
        cur.ratingSum += t.satisfactionRating;
        cur.ratingCount += 1;
      }
      map.set(t.assignedTo.id, cur);
    }
    const rows = [...map.values()].map((m) => ({
      technician: m.name,
      assigned: m.assigned,
      open: m.open,
      resolved: m.resolved,
      avgResolutionHours: m.resolved ? round1(m.totalResHours / m.resolved) : 0,
      breached: m.breached,
      rating: m.ratingCount ? round1(m.ratingSum / m.ratingCount) : "—",
    }));
    return {
      title: "Technician performance report",
      columns: [
        { key: "technician", label: "Technician" },
        { key: "assigned", label: "Assigned" },
        { key: "open", label: "Open" },
        { key: "resolved", label: "Resolved" },
        { key: "avgResolutionHours", label: "Avg. resolution (h)" },
        { key: "breached", label: "SLA breached" },
        { key: "rating", label: "Avg. rating" },
      ],
      rows,
      chart: rows.map((r) => ({ label: String(r.technician), value: Number(r.resolved) })),
      summary: [
        { label: "Technicians", value: rows.length },
        { label: "Resolved", value: resolvedTickets.length },
        { label: "Avg. resolution (h)", value: avgResHours },
      ],
    };
  }

  if (["wing", "category", "priority", "response", "resolution", "sla"].includes(reportType)) {
    const groups = new Map<
      string,
      { total: number; resolved: number; open: number; breached: number; respMinsSum: number; respCount: number; resHoursSum: number; resCount: number }
    >();
    for (const t of tickets) {
      const key =
        reportType === "wing"
          ? t.wing?.name ?? "Unassigned"
          : reportType === "category"
            ? t.category.name
            : t.priority;
      const cur = groups.get(key) ?? {
        total: 0,
        resolved: 0,
        open: 0,
        breached: 0,
        respMinsSum: 0,
        respCount: 0,
        resHoursSum: 0,
        resCount: 0,
      };
      cur.total += 1;
      if (t.resolvedAt) {
        cur.resolved += 1;
        cur.resHoursSum += (t.resolvedAt.getTime() - t.submittedAt.getTime()) / 3_600_000;
        cur.resCount += 1;
      }
      if (OPEN_TICKET_STATUSES.includes(t.status)) cur.open += 1;
      if (t.resolutionBreached) cur.breached += 1;
      if (t.firstResponseAt) {
        cur.respMinsSum += (t.firstResponseAt.getTime() - t.submittedAt.getTime()) / 60_000;
        cur.respCount += 1;
      }
      groups.set(key, cur);
    }
    const rows = [...groups.entries()].map(([group, s]) => ({
      group,
      total: s.total,
      open: s.open,
      resolved: s.resolved,
      avgResponseMins: s.respCount ? Math.round(s.respMinsSum / s.respCount) : 0,
      avgResolutionHours: s.resCount ? round1(s.resHoursSum / s.resCount) : 0,
      breached: s.breached,
      compliancePct: s.resolved ? Math.round(((s.resolved - s.breached) / s.resolved) * 100) : 100,
    }));
    return {
      title:
        reportType === "sla"
          ? "SLA compliance report"
          : reportType === "response"
            ? "Average response time report"
            : reportType === "resolution"
              ? "Average resolution time report"
              : `${reportType.charAt(0).toUpperCase() + reportType.slice(1)}-wise service requests`,
      columns: [
        { key: "group", label: "Group" },
        { key: "total", label: "Total" },
        { key: "open", label: "Open" },
        { key: "resolved", label: "Resolved" },
        { key: "avgResponseMins", label: "Avg. response (m)" },
        { key: "avgResolutionHours", label: "Avg. resolution (h)" },
        { key: "breached", label: "Breached" },
        { key: "compliancePct", label: "SLA %" },
      ],
      rows,
      chart: rows.map((r) => ({
        label: String(r.group),
        value:
          reportType === "response"
            ? Number(r.avgResponseMins)
            : reportType === "resolution"
              ? Number(r.avgResolutionHours)
              : reportType === "sla"
                ? Number(r.compliancePct)
                : Number(r.total),
      })),
      summary: [
        { label: "Total requests", value: tickets.length },
        { label: "SLA compliance", value: `${slaRate}%` },
        { label: "Avg. response (m)", value: avgRespMins },
        { label: "Avg. resolution (h)", value: avgResHours },
      ],
    };
  }

  const byStatus = new Map<string, number>();
  for (const t of tickets) byStatus.set(t.status, (byStatus.get(t.status) ?? 0) + 1);

  return {
    title:
      reportType === "pending"
        ? "Pending service requests"
        : reportType === "completed"
          ? "Completed service requests"
          : reportType === "overdue"
            ? "Overdue service requests"
            : "All service requisitions",
    columns: [
      { key: "ticketNumber", label: "Ticket" },
      { key: "title", label: "Title" },
      { key: "category", label: "Category" },
      { key: "priority", label: "Priority" },
      { key: "status", label: "Status" },
      { key: "wing", label: "Wing" },
      { key: "requester", label: "Requester" },
      { key: "technician", label: "Technician" },
      { key: "submittedAt", label: "Submitted" },
      { key: "resolvedAt", label: "Resolved" },
      { key: "breached", label: "SLA breached" },
    ],
    rows: tickets.map((t) => ({
      ticketNumber: t.ticketNumber,
      title: t.title,
      category: t.category.name,
      priority: t.priority,
      status: t.status,
      wing: t.wing?.name ?? "—",
      requester: t.requester.name,
      technician: t.assignedTo?.name ?? "Unassigned",
      submittedAt: isoDate(t.submittedAt),
      resolvedAt: isoDate(t.resolvedAt),
      breached: t.resolutionBreached ? "Yes" : "No",
    })),
    chart: [...byStatus.entries()].map(([label, value]) => ({ label, value })),
    summary: [
      { label: "Requests", value: tickets.length },
      { label: "SLA compliance", value: `${slaRate}%` },
      { label: "Breached", value: breachedCount },
      { label: "Avg. resolution (h)", value: avgResHours },
    ],
  };
}

export async function getReportFilters() {
  const [wings, assetCategories, serviceCategories, technicians] = await Promise.all([
    prisma.wing.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.assetCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.serviceCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    prisma.user.findMany({
      where: { status: "ACTIVE", roles: { some: { role: { key: { in: ["TECHNICIAN", "ICT_ADMIN", "SUPER_ADMIN"] } } } } },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return { wings, assetCategories, serviceCategories, technicians };
}
