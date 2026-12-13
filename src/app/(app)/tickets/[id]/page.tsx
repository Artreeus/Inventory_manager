import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Boxes,
  CalendarClock,
  CheckCircle2,
  CircleDot,
  History,
  ShieldAlert,
} from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getTicket, canSeeInternalNotes } from "@/server/services/tickets";
import { formatDateTime, formatRelativeTime } from "@/lib/format";
import { formatDurationMinutes, slaStateFor } from "@/lib/sla";
import { PageHeader, InfoBanner } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { PriorityBadge, SlaBadge, TicketStatusBadge } from "@/components/domain/badges";
import { CommentComposer, RequesterCard, TicketActionPanel } from "@/components/tickets/ticket-actions";
import { FileUploadList } from "@/components/forms/file-upload-card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Service request" };

export default async function TicketDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission([
    PERMISSIONS.TICKET_READ_OWN,
    PERMISSIONS.TICKET_READ_ALL,
    PERMISSIONS.TICKET_READ_WING,
    PERMISSIONS.TICKET_READ_ASSIGNED,
  ]);
  const { id } = await params;
  const query = await searchParams;
  const t = await getTranslations("tickets");
  const tc = await getTranslations("common");
  const tsla = await getTranslations("status.sla");
  const locale = await getLocale();

  const ticket = await getTicket(user, id);
  if (!ticket) notFound();

  const technicians = hasPermission(user.permissions, PERMISSIONS.TICKET_ASSIGN)
    ? await prisma.user.findMany({
        where: { status: "ACTIVE", roles: { some: { role: { key: { in: ["TECHNICIAN", "ICT_ADMIN", "SUPER_ADMIN"] } } } } },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];

  const permissions = {
    assign: hasPermission(user.permissions, PERMISSIONS.TICKET_ASSIGN),
    update: hasPermission(user.permissions, PERMISSIONS.TICKET_UPDATE),
    resolve: hasPermission(user.permissions, PERMISSIONS.TICKET_RESOLVE),
    close: hasPermission(user.permissions, PERMISSIONS.TICKET_CLOSE),
    reopen: hasPermission(user.permissions, [PERMISSIONS.TICKET_REOPEN, PERMISSIONS.TICKET_MANAGE]),
    hold: hasPermission(user.permissions, PERMISSIONS.TICKET_HOLD),
    escalate: hasPermission(user.permissions, PERMISSIONS.TICKET_ESCALATE),
    cancel: hasPermission(user.permissions, PERMISSIONS.TICKET_CANCEL),
    feedback: hasPermission(user.permissions, PERMISSIONS.TICKET_FEEDBACK),
    priorityChange: hasPermission(user.permissions, PERMISSIONS.TICKET_PRIORITY_CHANGE),
    commentPublic: hasPermission(user.permissions, PERMISSIONS.TICKET_COMMENT_PUBLIC),
    uploadAttachment: hasPermission(user.permissions, [
      PERMISSIONS.TICKET_COMMENT_PUBLIC,
      PERMISSIONS.TICKET_UPDATE,
      PERMISSIONS.TICKET_CREATE,
    ]),
    internalComment: canSeeInternalNotes(user),
  };

  const isRequester = ticket.requesterId === user.id;
  const created = query.created === "1";
  const slaState = slaStateFor(ticket);

  const history = [
    ...ticket.statusHistory.map((entry) => ({
      id: entry.id,
      at: entry.createdAt,
      kind: "status" as const,
      title: entry.fromStatus
        ? `${entry.fromStatus.replaceAll("_", " ")} → ${entry.toStatus.replaceAll("_", " ")}`
        : `Created as ${entry.toStatus.replaceAll("_", " ")}`,
      note: entry.note,
      by: entry.changedBy.name,
    })),
    ...ticket.priorityHistory.map((entry) => ({
      id: entry.id,
      at: entry.createdAt,
      kind: "priority" as const,
      title: `Priority ${entry.fromPriority ?? "—"} → ${entry.toPriority}`,
      note: entry.reason,
      by: entry.changedBy.name,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-[11px] text-muted">
        <Link href="/tickets" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="size-3" /> {t("title")}
        </Link>
        <span>/</span>
        <span className="font-mono">{ticket.ticketNumber}</span>
      </div>

      {created ? (
        <InfoBanner tone="green" icon={CheckCircle2}>
          {t("createSuccess", { ticket: ticket.ticketNumber })}
        </InfoBanner>
      ) : null}

      {ticket.isEscalated ? (
        <InfoBanner tone="red" icon={ShieldAlert}>
          This request has been escalated (level {ticket.escalationLevel}). ICT management has been notified.
        </InfoBanner>
      ) : null}

      <PageHeader
        eyebrow={<span className="font-mono">{ticket.ticketNumber}</span>}
        title={ticket.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <TicketStatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <SlaBadge state={slaState} />
            <span className="text-[11px] text-muted">
              {ticket.category.name} · {tc("submittedAt")} {formatRelativeTime(ticket.submittedAt, locale)}
            </span>
          </span>
        }
        actions={
          <TicketActionPanel
            ticketId={ticket.id}
            status={ticket.status}
            priority={ticket.priority}
            isRequester={isRequester}
            isEscalated={ticket.isEscalated}
            technicians={technicians}
            currentAssigneeId={ticket.assignedToId}
            permissions={permissions}
          />
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("description")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap text-[13px] leading-6 text-[#344054]">{ticket.description}</p>
              {ticket.resolutionNotes ? (
                <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50/60 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">{t("resolutionNotes")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-6 text-emerald-950">{ticket.resolutionNotes}</p>
                  {ticket.resolutionCategory ? (
                    <p className="mt-1 text-[11px] text-emerald-800">{ticket.resolutionCategory}</p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("communication")}</CardTitle>
                <CardDescription>
                  {ticket.comments.length} {ticket.comments.length === 1 ? "message" : "messages"}
                  {permissions.internalComment ? ` · ${t("internalNotesHidden")}` : ""}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {ticket.comments.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted">{t("noComments")}</p>
              ) : (
                <ol className="space-y-3">
                  {ticket.comments.map((comment) => {
                    const internal = comment.visibility === "INTERNAL";
                    return (
                      <li
                        key={comment.id}
                        className={cn(
                          "rounded-md border p-3",
                          internal ? "border-amber-200 bg-amber-50/50" : "border-border bg-surface",
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <Avatar name={comment.author.name} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-[12px] font-medium text-foreground">{comment.author.name}</p>
                              {internal ? (
                                <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-amber-900">
                                  {t("internalOnly")}
                                </span>
                              ) : null}
                              <span className="text-[10px] text-muted">{formatDateTime(comment.createdAt, locale)}</span>
                            </div>
                            <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-5 text-[#344054]">{comment.body}</p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              {permissions.commentPublic && ticket.status !== "CANCELLED" ? (
                <>
                  <Separator />
                  <CommentComposer ticketId={ticket.id} canInternal={permissions.internalComment} />
                </>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("activity")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-3 border-l border-border pl-4">
                {history.map((entry) => (
                  <li key={`${entry.kind}-${entry.id}`} className="relative">
                    <span className="absolute -left-[21px] top-1 flex size-2.5 items-center justify-center rounded-full border border-border bg-surface">
                      <span className={cn("size-1.5 rounded-full", entry.kind === "priority" ? "bg-amber-500" : "bg-primary")} />
                    </span>
                    <p className="text-[12px] font-medium capitalize text-foreground">{entry.title.toLowerCase()}</p>
                    {entry.note ? <p className="mt-0.5 whitespace-pre-wrap text-[11.5px] leading-5 text-muted">{entry.note}</p> : null}
                    <p className="mt-0.5 text-[10px] text-muted">
                      {entry.by} · {formatDateTime(entry.at, locale)}
                    </p>
                  </li>
                ))}
                <li className="relative">
                  <span className="absolute -left-[21px] top-1 flex size-2.5 items-center justify-center rounded-full border border-border bg-surface">
                    <CircleDot className="size-2 text-muted" />
                  </span>
                  <p className="text-[12px] font-medium text-foreground">Request submitted</p>
                  <p className="text-[10px] text-muted">
                    {ticket.createdBy.name} · {formatDateTime(ticket.submittedAt, locale)}
                  </p>
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("requesterInfo")}</CardTitle>
            </CardHeader>
            <CardContent>
              <RequesterCard
                name={ticket.requester.name}
                email={ticket.requester.email}
                employeeCode={ticket.requester.employeeProfile?.employeeCode}
                jobTitle={ticket.requester.employeeProfile?.jobTitle}
                wing={ticket.requester.employeeProfile?.wing.name ?? ticket.wing?.name}
                department={ticket.requester.employeeProfile?.department.name ?? ticket.department?.name}
                room={ticket.requester.employeeProfile?.room?.number ?? ticket.room?.number}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{tc("details")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[12px]">
              <Detail label={t("category")} value={ticket.category.name} />
              <Detail label={t("assignee")} value={ticket.assignedTo?.name ?? tc("unassigned")} />
              <Detail label={t("wing")} value={ticket.wing?.name ?? "—"} />
              <Detail label={t("department")} value={ticket.department?.name ?? "—"} />
              <Detail label={t("room")} value={ticket.room ? `${ticket.room.number} — ${ticket.room.name}` : "—"} />
              <Detail
                label={t("preferredVisit")}
                value={ticket.preferredVisitAt ? formatDateTime(ticket.preferredVisitAt, locale) : "—"}
              />
              <Detail label={tc("submittedAt")} value={formatDateTime(ticket.submittedAt, locale)} />
              {ticket.contactPhone ? <Detail label={t("contactPhone")} value={ticket.contactPhone} /> : null}
              {ticket.contactEmail ? <Detail label={t("contactEmail")} value={ticket.contactEmail} /> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("sla")}</CardTitle>
              <CardDescription>{tsla(slaState)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[12px]">
              <Detail
                label={t("responseDue")}
                value={ticket.slaResponseDueAt ? formatDateTime(ticket.slaResponseDueAt, locale) : "—"}
                icon={<CalendarClock className="size-3.5" />}
              />
              <Detail
                label={t("resolutionDue")}
                value={ticket.slaResolutionDueAt ? formatDateTime(ticket.slaResolutionDueAt, locale) : "—"}
                icon={<CalendarClock className="size-3.5" />}
              />
              <Detail label={t("firstResponse")} value={ticket.firstResponseAt ? formatDateTime(ticket.firstResponseAt, locale) : "—"} />
              <Detail
                label={t("resolvedAt")}
                value={ticket.resolvedAt ? formatDateTime(ticket.resolvedAt, locale) : "—"}
              />
              <Detail label="Hold time" value={formatDurationMinutes(ticket.holdMinutes)} />
              {ticket.reopenedCount > 0 ? (
                <p className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-900">
                  {t("reopenedCount", { count: ticket.reopenedCount })}
                </p>
              ) : null}
              {ticket.resolutionBreached || ticket.responseBreached ? (
                <p className="inline-flex items-center gap-1 text-[11px] text-critical">
                  <AlertTriangle className="size-3" /> {t("slaBreached")}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {ticket.asset ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("assetInfo")}</CardTitle>
              </CardHeader>
              <CardContent>
                <Link href={`/assets/${ticket.asset.id}`} className="group flex items-start gap-3 rounded-md border border-border p-2.5 transition-colors hover:bg-surface-muted">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-muted text-muted">
                    <Boxes className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[11px] text-primary">{ticket.asset.assetTag}</span>
                    <span className="block truncate text-[12px] font-medium text-foreground">{ticket.asset.name}</span>
                    <span className="block text-[10.5px] text-muted">
                      {ticket.asset.room?.number ? `Room ${ticket.asset.room.number}` : "No room"}
                    </span>
                  </span>
                  <ArrowRight className="size-3.5 text-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>{tc("upload")}</CardTitle>
            </CardHeader>
            <CardContent>
              <FileUploadList
                uploadUrl={`/api/tickets/${ticket.id}/attachments`}
                downloadKind="ticket-attachment"
                canUpload={permissions.uploadAttachment && !["CLOSED", "CANCELLED", "REJECTED"].includes(ticket.status)}
                emptyLabel={tc("noResults")}
                files={ticket.attachments.map((att) => ({
                  id: att.id,
                  name: att.name,
                  size: att.size,
                  uploadedBy: att.uploadedBy,
                  createdAtLabel: formatDateTime(att.createdAt, locale),
                }))}
              />
            </CardContent>
          </Card>

          {ticket.satisfactionRating ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("feedback")}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-[20px] font-semibold tabular text-amber-500">
                  {"★".repeat(ticket.satisfactionRating)}
                  <span className="text-[#d0d5dd]">{"★".repeat(5 - ticket.satisfactionRating)}</span>
                </p>
                {ticket.feedbackComment ? <p className="mt-1 text-[12px] leading-5 text-muted">“{ticket.feedbackComment}”</p> : null}
              </CardContent>
            </Card>
          ) : null}

          <div className="flex items-center gap-2 text-[11px] text-muted">
            <History className="size-3.5" /> {t("activity")}: {history.length + 1} events
          </div>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value, icon }: { label: string; value: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="inline-flex items-center gap-1 text-muted">
        {icon}
        {label}
      </span>
      <span className="max-w-[62%] break-words text-right font-medium text-foreground">{value}</span>
    </div>
  );
}
