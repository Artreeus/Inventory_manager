import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { AlertTriangle, CheckCircle2, Clock, Inbox, Wrench } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { getWorkspaceData } from "@/server/services/tickets";
import { formatDate, formatDateTime, formatRelativeTime, formatNumber } from "@/lib/format";
import { slaStateFor } from "@/lib/sla";
import { PageHeader, MetricCard, EmptyState, InfoBanner } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from "@/components/ui/table";
import { PriorityBadge, SlaBadge, TicketStatusBadge } from "@/components/domain/badges";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { StaggerGroup, StaggerItem } from "@/components/ui/motion";

export const metadata: Metadata = { title: "Technician workspace" };

export default async function WorkspacePage() {
  const user = await requirePermission(PERMISSIONS.TICKET_READ_ASSIGNED, "/workspace");
  const t = await getTranslations("tickets");
  const td = await getTranslations("dashboard");
  const tc = await getTranslations("common");
  const tt = await getTranslations("status.ticket");
  const locale = await getLocale();
  const data = await getWorkspaceData(user);

  const overdue = data.queue.filter((ticket) => ticket.slaResolutionDueAt && ticket.slaResolutionDueAt < new Date());
  const active = data.queue.filter((ticket) => ["ACCEPTED", "IN_PROGRESS"].includes(ticket.status)).length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={formatDate(new Date(), locale, { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
        title={t("queue")}
        description={t("queueSubtitle")}
        actions={
          <Button variant="secondary" asChild>
            <Link href="/tickets?view=assigned">
              <Inbox className="size-4" /> {tc("viewAll")}
            </Link>
          </Button>
        }
      />

      {overdue.length > 0 ? (
        <InfoBanner tone="red" icon={AlertTriangle}>
          <strong>{overdue.length}</strong> assigned {overdue.length === 1 ? "request is" : "requests are"} past the SLA resolution target.
        </InfoBanner>
      ) : null}

      <StaggerGroup className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StaggerItem><MetricCard label={t("queue")} value={formatNumber(data.queue.length, locale)} icon={Inbox} tone="blue" /></StaggerItem>
        <StaggerItem><MetricCard label={tt("IN_PROGRESS")} value={formatNumber(active, locale)} icon={Wrench} tone="indigo" /></StaggerItem>
        <StaggerItem><MetricCard label={t("slaBreached")} value={formatNumber(overdue.length, locale)} icon={AlertTriangle} tone={overdue.length ? "red" : "default"} /></StaggerItem>
        <StaggerItem><MetricCard label={td("metrics.completedWeek")} value={formatNumber(data.completed.length, locale)} icon={CheckCircle2} tone="green" /></StaggerItem>
      </StaggerGroup>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("queue")}</CardTitle>
            <CardDescription>{data.queue.length} open assignment(s), ordered by SLA risk.</CardDescription>
          </CardHeader>
          {data.queue.length === 0 ? (
            <EmptyState icon={CheckCircle2} title={td("empty.work")} description={td("empty.workHint")} />
          ) : (
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("ticketNumber")}</TableHead>
                    <TableHead>{t("requestTitle")}</TableHead>
                    <TableHead>{tc("priority")}</TableHead>
                    <TableHead>{tc("status")}</TableHead>
                    <TableHead>{t("sla")}</TableHead>
                    <TableHead className="text-right">{t("resolutionDue")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.queue.map((ticket) => (
                    <TableRow key={ticket.id}>
                      <TableCell>
                        <Link href={`/tickets/${ticket.id}`} className="font-mono text-[11px] font-medium text-primary hover:underline">
                          {ticket.ticketNumber}
                        </Link>
                      </TableCell>
                      <TableCell className="max-w-[280px]">
                        <Link href={`/tickets/${ticket.id}`} className="block truncate text-[12.5px] font-medium hover:text-primary">
                          {ticket.title}
                        </Link>
                        <p className="truncate text-[10.5px] text-muted">
                          {ticket.requester.name}
                          {ticket.wing?.name ? ` · ${ticket.wing.name}` : ""}
                          {ticket.asset ? ` · ${ticket.asset.assetTag}` : ""}
                        </p>
                      </TableCell>
                      <TableCell>
                        <PriorityBadge priority={ticket.priority} />
                      </TableCell>
                      <TableCell>
                        <TicketStatusBadge status={ticket.status} />
                      </TableCell>
                      <TableCell>
                        <SlaBadge state={slaStateFor(ticket)} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right text-[10.5px] text-muted" title={formatDateTime(ticket.slaResolutionDueAt, locale)}>
                        {ticket.slaResolutionDueAt ? formatRelativeTime(ticket.slaResolutionDueAt, locale) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{td("sections.upcomingSla")}</CardTitle>
              <CardDescription>Due within the next 24 hours.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.upcoming.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted">{tc("noResults")}</p>
              ) : (
                data.upcoming.map((ticket) => (
                  <Link
                    key={ticket.id}
                    href={`/tickets/${ticket.id}`}
                    className="flex items-start gap-2 rounded-md border border-border p-2 transition-colors hover:bg-surface-muted"
                  >
                    <Clock className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-foreground">{ticket.title}</span>
                      <span className="block text-[10px] text-muted">
                        {ticket.ticketNumber} · {formatRelativeTime(ticket.slaResolutionDueAt, locale)}
                      </span>
                    </span>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("tabs.resolved")}</CardTitle>
              <CardDescription>Completed in the last 7 days.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.completed.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted">{tc("noResults")}</p>
              ) : (
                data.completed.map((ticket) => (
                  <Link
                    key={ticket.id}
                    href={`/tickets/${ticket.id}`}
                    className="flex items-start gap-2 rounded-md p-2 transition-colors hover:bg-surface-muted"
                  >
                    <Avatar name={ticket.requester.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-medium text-foreground">{ticket.title}</span>
                      <span className="block text-[10px] text-muted">
                        {ticket.requester.name} · {formatRelativeTime(ticket.resolvedAt, locale)}
                      </span>
                    </span>
                    <CheckCircle2 className="mt-0.5 size-3.5 text-success" />
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
