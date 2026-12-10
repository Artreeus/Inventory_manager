import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock,
  Gauge,
  Plus,
  ShieldAlert,
  TicketCheck,
  UserCheck,
  Wrench,
} from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getDashboardData } from "@/server/services/dashboard";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { formatCurrency, formatDate, formatNumber, formatRelativeTime } from "@/lib/format";
import { slaStateFor } from "@/lib/sla";
import { PageHeader, MetricCard, EmptyState, InfoBanner } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar } from "@/components/ui/avatar";
import { AnimatedBar, StaggerGroup, StaggerItem } from "@/components/ui/motion";
import { SlaBadge, PriorityBadge, TicketStatusBadge, AssetStatusBadge } from "@/components/domain/badges";
import { BarSeriesChart, TrendChart } from "@/components/charts/chart-kit";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const t = await getTranslations("dashboard");
  const tc = await getTranslations("common");
  const tt = await getTranslations("tickets");
  const locale = await getLocale();
  const data = await getDashboardData(user);
  const m = data.metrics;

  const isEmployeeOnly = data.scope.isEmployeeOnly && !data.scope.isManagement && !user.roles.includes("TECHNICIAN");
  const isTechnician = user.roles.includes("TECHNICIAN") && !hasPermission(user.permissions, PERMISSIONS.DASHBOARD_MANAGEMENT);

  const subtitle = isEmployeeOnly
    ? t("employeeSubtitle")
    : isTechnician && !hasPermission(user.permissions, PERMISSIONS.ASSET_READ)
      ? t("technicianSubtitle")
      : data.scope.isManagement && !hasPermission(user.permissions, [PERMISSIONS.TICKET_MANAGE])
        ? t("managementSubtitle")
        : t("subtitle");

  const today = formatDate(new Date(), locale, { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
  const canViewReports = hasPermission(user.permissions, [
    PERMISSIONS.REPORT_EXPORT,
    PERMISSIONS.REPORT_ASSET,
    PERMISSIONS.REPORT_SERVICE,
    PERMISSIONS.REPORT_WING,
  ]);
  const canViewAssetReports = hasPermission(user.permissions, [
    PERMISSIONS.REPORT_ASSET,
    PERMISSIONS.REPORT_WING,
    PERMISSIONS.REPORT_EXPORT,
  ]);
  const canViewServiceReports = hasPermission(user.permissions, [
    PERMISSIONS.REPORT_SERVICE,
    PERMISSIONS.REPORT_WING,
    PERMISSIONS.REPORT_EXPORT,
  ]);
  const canCreateTicket = hasPermission(user.permissions, PERMISSIONS.TICKET_CREATE);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={today}
        title={t("welcome", { name: user.name.split(" ")[0] })}
        description={subtitle}
        actions={
          <>
            {canViewReports ? (
              <Button variant="secondary" asChild>
                <Link href="/reports">
                  <Gauge className="size-4" /> {tc("overview")}
                </Link>
              </Button>
            ) : null}
            {canCreateTicket ? (
              <Button variant="primary" asChild>
                <Link href="/tickets/new">
                  <Plus className="size-4" /> {t("quickRequest")}
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {m.overdueTickets > 0 && hasPermission(user.permissions, [PERMISSIONS.TICKET_READ_ALL, PERMISSIONS.TICKET_READ_WING, PERMISSIONS.TICKET_READ_ASSIGNED]) ? (
        <InfoBanner tone="red" icon={AlertTriangle}>
          <strong className="font-semibold">{t("metrics.overdue")}: {m.overdueTickets}.</strong>{" "}
          <Link href="/tickets?view=overdue" className="underline underline-offset-2">
            {tt("tabs.overdue")}
          </Link>{" "}
          — {t("sections.upcomingSla")}.
        </InfoBanner>
      ) : null}

      {isEmployeeOnly ? (
        <>
          <StaggerGroup className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StaggerItem><MetricCard label={t("metrics.myAssets")} value={formatNumber(m.myAssets, locale)} icon={Boxes} tone="blue" href="/assets?scope=mine" /></StaggerItem>
            <StaggerItem><MetricCard label={t("metrics.myOpen")} value={formatNumber(m.myOpenTickets, locale)} icon={ClipboardList} tone="amber" href="/tickets" /></StaggerItem>
            <StaggerItem><MetricCard label={t("metrics.myPending")} value={formatNumber(data.myTickets.filter((x) => x.status === "EMPLOYEE_CONFIRMATION").length, locale)} icon={Clock} tone="indigo" href="/tickets?status=EMPLOYEE_CONFIRMATION" /></StaggerItem>
            <StaggerItem><MetricCard label={t("metrics.myResolved")} value={formatNumber(data.myTickets.filter((x) => ["RESOLVED", "CLOSED"].includes(x.status)).length, locale)} icon={CheckCircle2} tone="green" href="/tickets" /></StaggerItem>
          </StaggerGroup>

          <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>{t("sections.myTickets")}</CardTitle>
                  <CardDescription>{t("quickRequestHint")}</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/tickets">
                    {tc("viewAll")} <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {data.myTickets.length === 0 ? (
                  <EmptyState icon={TicketCheck} title={t("empty.tickets")} description={t("empty.ticketsHint")} action={<Button size="sm" variant="primary" asChild><Link href="/tickets/new">{t("quickRequest")}</Link></Button>} />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{tt("ticketNumber")}</TableHead>
                        <TableHead>{tt("requestTitle")}</TableHead>
                        <TableHead>{tc("status")}</TableHead>
                        <TableHead className="text-right">{tc("createdAt")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.myTickets.map((ticket) => (
                        <TableRow key={ticket.id}>
                          <TableCell>
                            <Link href={`/tickets/${ticket.id}`} className="font-mono text-[11.5px] font-medium text-primary hover:underline">
                              {ticket.ticketNumber}
                            </Link>
                          </TableCell>
                          <TableCell className="max-w-[320px] truncate">{ticket.title}</TableCell>
                          <TableCell><TicketStatusBadge status={ticket.status} /></TableCell>
                          <TableCell className="text-right text-[11px] text-muted">{formatRelativeTime(ticket.submittedAt, locale)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("sections.myAssets")}</CardTitle>
                <CardDescription>{t("quickRequestHint")}</CardDescription>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {data.myAssets.length === 0 ? (
                  <EmptyState icon={Boxes} title={t("empty.assets")} description={t("empty.assetsHint")} />
                ) : (
                  <ul className="divide-y divide-border">
                    {data.myAssets.map((asset) => (
                      <li key={asset.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted">
                          <Boxes className="size-3.5 text-muted" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link href={`/assets/${asset.id}`} className="block truncate text-[12.5px] font-medium text-foreground hover:text-primary">
                            {asset.name}
                          </Link>
                          <p className="truncate font-mono text-[10.5px] text-muted">{asset.assetTag}{asset.room ? ` · ${asset.room.number}` : ""}</p>
                        </div>
                        <AssetStatusBadge status={asset.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <>
          <StaggerGroup className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {hasPermission(user.permissions, [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING]) ? (
              <>
                <StaggerItem><MetricCard label={t("metrics.totalAssets")} value={formatNumber(m.totalAssets, locale)} icon={Boxes} tone="blue" href="/assets" hint={`${formatNumber(m.assignedAssets, locale)} ${t("metrics.assignedAssets").toLowerCase()}`} /></StaggerItem>
                <StaggerItem><MetricCard label={t("metrics.availableAssets")} value={formatNumber(m.availableAssets, locale)} icon={CheckCircle2} tone="green" href="/assets?status=AVAILABLE" hint={`${formatNumber(m.faultyAssets, locale)} ${t("metrics.faultyAssets").toLowerCase()}`} /></StaggerItem>
              </>
            ) : (
              <>
                <StaggerItem><MetricCard label={t("metrics.assignedTickets")} value={formatNumber(m.openTickets, locale)} icon={ClipboardList} tone="indigo" href="/workspace" /></StaggerItem>
                <StaggerItem><MetricCard label={t("metrics.dueSoon")} value={formatNumber(m.overdueTickets, locale)} icon={AlertTriangle} tone="red" href="/workspace" /></StaggerItem>
              </>
            )}
            <StaggerItem><MetricCard label={t("metrics.openTickets")} value={formatNumber(m.openTickets, locale)} icon={TicketCheck} tone="amber" href="/tickets" hint={`${formatNumber(m.unassignedTickets, locale)} ${t("metrics.unassigned").toLowerCase()}`} /></StaggerItem>
            <StaggerItem><MetricCard
              label={t("metrics.slaCompliance")}
              value={m.slaCompliance === null ? "—" : `${m.slaCompliance}%`}
              icon={ShieldAlert}
              tone={m.slaCompliance !== null && m.slaCompliance < 85 ? "red" : "green"}
              hint={m.slaBreached > 0 ? t("overdueCount", { count: m.slaBreached }) : t("avgHours", { value: m.avgResolutionHours })}
              href={canViewServiceReports ? "/reports/service" : undefined}
            /></StaggerItem>
          </StaggerGroup>

          {isTechnician ? (
            <StaggerGroup className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StaggerItem><MetricCard label={t("metrics.assignedTickets")} value={formatNumber(data.tickets.length, locale)} icon={Wrench} tone="indigo" href="/workspace" /></StaggerItem>
              <StaggerItem><MetricCard label={t("metrics.inProgress")} value={formatNumber(m.inProgress, locale)} icon={Clock} tone="amber" /></StaggerItem>
              <StaggerItem><MetricCard label={t("metrics.completedWeek")} value={formatNumber(data.workload.find((w) => w.id === user.id)?.resolved ?? 0, locale)} icon={CheckCircle2} tone="green" /></StaggerItem>
              <StaggerItem><MetricCard label={t("metrics.overdue")} value={formatNumber(m.overdueTickets, locale)} icon={AlertTriangle} tone={m.overdueTickets ? "red" : "default"} href="/tickets?view=overdue" /></StaggerItem>
            </StaggerGroup>
          ) : null}

          <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>{t("sections.ticketTrend")}</CardTitle>
                <CardDescription>{t("sections.ticketTrendHint")}</CardDescription>
              </CardHeader>
              <CardContent>
                <TrendChart
                  data={data.trend.map((row) => ({ label: row.label, primary: row.submitted, secondary: row.resolved }))}
                  primaryLabel={t("submitted")}
                  secondaryLabel={t("resolved")}
                />
                <div className="mt-2 flex items-center gap-4 text-[10.5px] text-muted">
                  <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[#3450d3]" /> {t("submitted")}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-[#0f7b4f]" /> {t("resolved")}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("sections.categoryDistribution")}</CardTitle>
                <CardDescription>{tc("month")}</CardDescription>
              </CardHeader>
              <CardContent>
                {data.byCategory.length === 0 ? (
                  <EmptyState title={tc("noResults")} description={tc("noResultsHint")} />
                ) : (
                  <BarSeriesChart data={data.byCategory.map((row) => ({ label: row.name, value: row.count }))} horizontal height={228} />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>{t("sections.recentTickets")}</CardTitle>
                  <CardDescription>{data.recentTickets.length ? `${data.recentTickets.length} ${tc("showing", { from: 1, to: data.recentTickets.length, total: m.totalTickets })}` : tc("noResults")}</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/tickets">{tc("viewAll")} <ArrowRight className="size-3.5" /></Link>
                </Button>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {data.recentTickets.length === 0 ? (
                  <EmptyState title={t("empty.tickets")} description={t("empty.ticketsHint")} />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{tt("ticketNumber")}</TableHead>
                        <TableHead>{tt("requestTitle")}</TableHead>
                        <TableHead>{tc("priority")}</TableHead>
                        <TableHead>{tc("status")}</TableHead>
                        <TableHead className="text-right">{tt("sla")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.recentTickets.map((ticket) => (
                        <TableRow key={ticket.id}>
                          <TableCell>
                            <Link href={`/tickets/${ticket.id}`} className="font-mono text-[11px] font-medium text-primary hover:underline">
                              {ticket.ticketNumber}
                            </Link>
                            <p className="mt-0.5 text-[10px] text-muted">{ticket.wing?.name ?? "—"}</p>
                          </TableCell>
                          <TableCell className="max-w-[280px]">
                            <p className="truncate text-[12.5px] font-medium text-foreground">{ticket.title}</p>
                            <p className="truncate text-[10.5px] text-muted">{ticket.requester.name} · {ticket.category.name}</p>
                          </TableCell>
                          <TableCell><PriorityBadge priority={ticket.priority} /></TableCell>
                          <TableCell><TicketStatusBadge status={ticket.status} /></TableCell>
                          <TableCell className="text-right">
                            <SlaBadge state={slaStateFor(ticket)} />
                            <p className="mt-0.5 text-[10px] text-muted">{formatRelativeTime(ticket.submittedAt, locale)}</p>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-4">
              {hasPermission(user.permissions, [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING]) ? (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("sections.slaPerformance")}</CardTitle>
                    <CardDescription>{t("sections.warrantyList")}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-[28px] font-semibold leading-none tracking-tight tabular">{m.slaCompliance ?? "—"}<span className="text-base text-muted">%</span></p>
                        <p className="mt-1 text-[11px] text-muted">{t("complianceValue", { value: m.slaCompliance ?? 0 })}</p>
                      </div>
                      <div className="text-right text-[11px]">
                        <p className="text-success">{m.slaMet} {t("resolved").toLowerCase()}</p>
                        <p className="text-critical">{m.slaBreached} {tt("slaBreached").toLowerCase()}</p>
                      </div>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                      <AnimatedBar value={m.slaCompliance ?? 0} className="bg-success" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-[11px]">
                      <div>
                        <p className="text-muted">{t("metrics.warrantyExpiring")}</p>
                        <p className="mt-0.5 text-[15px] font-semibold tabular">{m.warrantyExpiring}</p>
                      </div>
                      <div>
                        <p className="text-muted">{t("metrics.maintenanceCost")}</p>
                        <p className="mt-0.5 text-[15px] font-semibold tabular">{formatCurrency(m.maintenanceSpend, locale)}</p>
                      </div>
                    </div>
                    {canViewAssetReports ? (
                      <Button variant="outline" size="sm" className="w-full" asChild>
                        <Link href="/reports/assets">{t("sections.warrantyList")} <ArrowUpRight className="size-3.5" /></Link>
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              <Card>
                <CardHeader>
                  <CardTitle>{t("sections.technicianWorkload")}</CardTitle>
                  <CardDescription>{t("metrics.activeTechnicians")}: {m.activeTechnicians}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {data.workload.length === 0 ? (
                    <p className="text-xs text-muted">{tc("noResults")}</p>
                  ) : (
                    data.workload.slice(0, 5).map((tech) => (
                      <div key={tech.id} className="flex items-center gap-2.5">
                        <Avatar name={tech.name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-medium text-foreground">{tech.name}</p>
                          <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-muted">
                            <AnimatedBar
                              value={(tech.open / Math.max(1, ...data.workload.map((w) => w.open))) * 100}
                              className="bg-primary"
                            />
                          </div>
                        </div>
                        <div className="text-right text-[10.5px]">
                          <p className="font-medium text-foreground tabular">{tech.open} open</p>
                          <p className="text-muted tabular">{tech.resolved} done</p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {hasPermission(user.permissions, PERMISSIONS.ASSET_READ) ? (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("sections.wingAssets")}</CardTitle>
                    <CardDescription>{t("metrics.totalAssets")}: {m.totalAssets}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BarSeriesChart data={data.assetByWing.slice(0, 7).map((row) => ({ label: row.name, value: row.count }))} horizontal height={180} color="#0f7b4f" />
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>

          {isTechnician ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <CardTitle>{t("sections.queue")}</CardTitle>
                  <CardDescription>{t("sections.upcomingSla")}</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/workspace">{tc("viewAll")} <ArrowRight className="size-3.5" /></Link>
                </Button>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {data.tickets.length === 0 ? (
                  <EmptyState icon={CheckCircle2} title={t("empty.work")} description={t("empty.workHint")} />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{tt("ticketNumber")}</TableHead>
                        <TableHead>{tt("requestTitle")}</TableHead>
                        <TableHead>{tc("priority")}</TableHead>
                        <TableHead>{tc("status")}</TableHead>
                        <TableHead className="text-right">{tt("resolutionDue")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.tickets.map((ticket) => (
                        <TableRow key={ticket.id}>
                          <TableCell>
                            <Link href={`/tickets/${ticket.id}`} className="font-mono text-[11px] font-medium text-primary hover:underline">{ticket.ticketNumber}</Link>
                          </TableCell>
                          <TableCell className="max-w-[320px]">
                            <p className="truncate text-[12.5px] font-medium">{ticket.title}</p>
                            <p className="truncate text-[10.5px] text-muted">{ticket.requester.name} · {ticket.wing?.name ?? "—"}</p>
                          </TableCell>
                          <TableCell><PriorityBadge priority={ticket.priority} /></TableCell>
                          <TableCell><TicketStatusBadge status={ticket.status} /></TableCell>
                          <TableCell className="text-right text-[11px] text-muted">
                            {ticket.slaResolutionDueAt ? formatRelativeTime(ticket.slaResolutionDueAt, locale) : "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          ) : null}
        </>
      )}

      {data.pendingAcknowledgements.length > 0 ? (
        <InfoBanner tone="amber" icon={UserCheck}>
          {data.pendingAcknowledgements.length} {tc("important").toLowerCase()} —{" "}
          <Link href="/assets" className="underline underline-offset-2">review handovers</Link>.
        </InfoBanner>
      ) : null}
    </div>
  );
}
