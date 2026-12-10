import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Filter, Plus, Search, TicketCheck } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { listTickets } from "@/server/services/tickets";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { slaStateFor } from "@/lib/sla";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { PriorityBadge, SlaBadge, TicketStatusBadge } from "@/components/domain/badges";
import { PRIORITIES } from "@/lib/constants";

export const metadata: Metadata = { title: "Service requests" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function TicketsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission([
    PERMISSIONS.TICKET_READ_OWN,
    PERMISSIONS.TICKET_READ_ALL,
    PERMISSIONS.TICKET_READ_WING,
    PERMISSIONS.TICKET_READ_ASSIGNED,
  ]);
  const t = await getTranslations("tickets");
  const tc = await getTranslations("common");
  const ts = await getTranslations("status.priority");
  const locale = await getLocale();
  const raw = await searchParams;

  const params = {
    q: first(raw.q),
    status: first(raw.status),
    priority: first(raw.priority),
    categoryId: first(raw.categoryId),
    wingId: first(raw.wingId),
    technicianId: first(raw.technicianId),
    view: first(raw.view),
    from: first(raw.from),
    to: first(raw.to),
    page: first(raw.page),
    pageSize: first(raw.pageSize),
    sort: first(raw.sort),
    dir: first(raw.dir),
  };

  const canAssign = hasPermission(user.permissions, PERMISSIONS.TICKET_ASSIGN);
  const [data, categories, wings, technicians] = await Promise.all([
    listTickets(user, params),
    prisma.serviceCategory.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    hasPermission(user.permissions, PERMISSIONS.ORG_READ)
      ? prisma.wing.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } })
      : Promise.resolve([]),
    canAssign
      ? prisma.user.findMany({
          where: { status: "ACTIVE", roles: { some: { role: { key: { in: ["TECHNICIAN", "ICT_ADMIN", "SUPER_ADMIN"] } } } } },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  const counts = data.statusCounts;
  const tabs: { key: string; label: string; count: number }[] = [
    { key: "", label: t("tabs.all"), count: Object.values(counts).reduce((sum, value) => sum + value, 0) },
    { key: "new", label: t("tabs.new"), count: (counts.NEW ?? 0) + (counts.SUBMITTED ?? 0) },
    { key: "unassigned", label: t("tabs.unassigned"), count: data.unassigned },
    { key: "in_progress", label: t("tabs.in_progress"), count: (counts.ASSIGNED ?? 0) + (counts.ACCEPTED ?? 0) + (counts.IN_PROGRESS ?? 0) },
    { key: "on_hold", label: t("tabs.on_hold"), count: counts.ON_HOLD ?? 0 },
    { key: "overdue", label: t("tabs.overdue"), count: data.overdue },
    { key: "resolved", label: t("tabs.resolved"), count: (counts.RESOLVED ?? 0) + (counts.EMPLOYEE_CONFIRMATION ?? 0) },
    { key: "closed", label: t("tabs.closed"), count: counts.CLOSED ?? 0 },
    { key: "reopened", label: t("tabs.reopened"), count: counts.REOPENED ?? 0 },
  ];

  function tabHref(view: string) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key !== "page" && key !== "view" && value) search.set(key, value);
    }
    if (view) search.set("view", view);
    return `/tickets${search.toString() ? `?${search.toString()}` : ""}`;
  }

  const paginationQuery: Record<string, string | undefined> = { ...params };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          hasPermission(user.permissions, PERMISSIONS.TICKET_CREATE) ? (
            <Button variant="primary" asChild>
              <Link href="/tickets/new">
                <Plus className="size-4" /> {t("newTitle")}
              </Link>
            </Button>
          ) : null
        }
      />

      <Card className="overflow-hidden">
        <div className="flex items-center gap-1 overflow-x-auto border-b border-border px-2 py-1.5">
          {tabs.map((tab) => {
            const active = (params.view ?? "") === tab.key;
            return (
              <Link
                key={tab.key || "all"}
                href={tabHref(tab.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                  active ? "bg-primary/10 text-primary" : "text-muted hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                {tab.label}
                <span className={`rounded px-1 text-[10px] tabular ${active ? "bg-primary/15" : "bg-surface-muted text-muted"}`}>
                  {tab.count}
                </span>
              </Link>
            );
          })}
        </div>

        <form action="/tickets" className="flex flex-wrap items-end gap-2 border-b border-border bg-surface-muted/40 px-3 py-2.5">
          <input type="hidden" name="view" value={params.view ?? ""} />
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input name="q" defaultValue={params.q} placeholder={t("searchPlaceholder")} className="h-8 pl-8 text-xs" />
          </div>
          <Select name="status" defaultValue={params.status ?? ""} className="h-8 w-auto min-w-[130px] text-xs" aria-label={tc("status")}>
            <option value="">{tc("all")} — {tc("status")}</option>
            {(["NEW", "SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "ON_HOLD", "RESOLVED", "EMPLOYEE_CONFIRMATION", "CLOSED", "REJECTED", "CANCELLED", "REOPENED"] as const).map((status) => (
              <option key={status} value={status}>
                {status.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
          <Select name="priority" defaultValue={params.priority ?? ""} className="h-8 w-auto text-xs" aria-label={tc("priority")}>
            <option value="">{tc("all")} — {tc("priority")}</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {ts(priority)}
              </option>
            ))}
          </Select>
          <Select name="categoryId" defaultValue={params.categoryId ?? ""} className="h-8 w-auto min-w-[140px] text-xs" aria-label={t("category")}>
            <option value="">{tc("all")} — {t("category")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          {wings.length ? (
            <Select name="wingId" defaultValue={params.wingId ?? ""} className="h-8 w-auto min-w-[130px] text-xs" aria-label={t("wing")}>
              <option value="">{tc("all")} — {t("wing")}</option>
              {wings.map((wing) => (
                <option key={wing.id} value={wing.id}>
                  {wing.name}
                </option>
              ))}
            </Select>
          ) : null}
          {technicians.length ? (
            <Select name="technicianId" defaultValue={params.technicianId ?? ""} className="h-8 w-auto min-w-[140px] text-xs" aria-label={t("assignee")}>
              <option value="">{tc("all")} — {t("assignee")}</option>
              {technicians.map((technician) => (
                <option key={technician.id} value={technician.id}>
                  {technician.name}
                </option>
              ))}
            </Select>
          ) : null}
          <Button type="submit" size="sm" variant="secondary">
            <Filter className="size-3.5" /> {tc("apply")}
          </Button>
          <Button type="button" size="sm" variant="ghost" asChild>
            <Link href="/tickets">{tc("reset")}</Link>
          </Button>
        </form>

        {data.items.length === 0 ? (
          <EmptyState icon={TicketCheck} title={tc("noResults")} description={tc("noResultsHint")} />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("ticketNumber")}</TableHead>
                    <TableHead>{t("requestTitle")}</TableHead>
                    <TableHead>{t("requester")}</TableHead>
                    <TableHead>{t("category")}</TableHead>
                    <TableHead>{tc("priority")}</TableHead>
                    <TableHead>{tc("status")}</TableHead>
                    <TableHead>{t("assignee")}</TableHead>
                    <TableHead>{t("sla")}</TableHead>
                    <TableHead className="text-right">{tc("submittedAt")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((ticket) => (
                    <TableRow key={ticket.id} className="cursor-pointer">
                      <TableCell>
                        <Link href={`/tickets/${ticket.id}`} className="font-mono text-[11px] font-medium text-primary hover:underline">
                          {ticket.ticketNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[300px]">
                        <Link href={`/tickets/${ticket.id}`} className="block truncate text-[12.5px] font-medium text-foreground hover:text-primary">
                          {ticket.title}
                        </Link>
                        <p className="truncate text-[10.5px] text-muted">
                          {ticket.asset ? `${ticket.asset.assetTag} · ` : ""}
                          {ticket.wing?.name ?? "—"}
                          {ticket.room?.number ? ` · Room ${ticket.room.number}` : ""}
                        </p>
                      </TableCell>
                      <TableCell className="text-[12px]">{ticket.requester.name}</TableCell>
                      <TableCell className="whitespace-nowrap text-[11.5px] text-muted">{ticket.category.name}</TableCell>
                      <TableCell>
                        <PriorityBadge priority={ticket.priority} />
                      </TableCell>
                      <TableCell>
                        <TicketStatusBadge status={ticket.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[11.5px]">
                        {ticket.assignedTo?.name ?? <span className="text-muted">{tc("unassigned")}</span>}
                      </TableCell>
                      <TableCell>
                        <SlaBadge state={slaStateFor(ticket)} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right text-[10.5px] text-muted" title={formatDateTime(ticket.submittedAt, locale)}>
                        {formatRelativeTime(ticket.submittedAt, locale)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <Pagination page={data.page} pageCount={data.pageCount} basePath="/tickets" query={paginationQuery} />
          </>
        )}
      </Card>
    </div>
  );
}
