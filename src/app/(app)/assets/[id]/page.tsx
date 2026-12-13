import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  ArrowLeftRight,
  CalendarClock,
  ClipboardList,
  History,
  MapPin,
  MonitorCog,
  Pencil,
  ShieldCheck,
  TicketCheck,
  UserRound,
  Wrench,
} from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { getAsset, getAssetLookups } from "@/server/services/assets";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/format";
import { PageHeader, DetailList, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { AssetConditionBadge, AssetStatusBadge, PriorityBadge, TicketStatusBadge, TransferStatusBadge } from "@/components/domain/badges";
import { AssetActionPanel } from "@/components/assets/asset-actions";
import { AssetPhotoCard } from "@/components/assets/asset-photo-card";
import { FileUploadList } from "@/components/forms/file-upload-card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Asset" };

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission(
    [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING, PERMISSIONS.ASSET_READ_OWN],
    "/assets",
  );
  const { id } = await params;
  const t = await getTranslations("assets");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const asset = await getAsset(user, id);
  if (!asset) notFound();

  const canAssign = hasPermission(user.permissions, PERMISSIONS.ASSET_ASSIGN);
  const lookups = canAssign || hasPermission(user.permissions, PERMISSIONS.ASSET_TRANSFER_REQUEST)
    ? await getAssetLookups()
    : null;

  const pendingAssignment = asset.assignments.find(
    (assignment) => assignment.isCurrent && assignment.acknowledgementStatus === "PENDING",
  );
  const isMyAssignment = Boolean(pendingAssignment && user.employee && pendingAssignment.employeeId === user.employee.id);

  const permissions = {
    assign: canAssign,
    acknowledge: hasPermission(user.permissions, PERMISSIONS.ASSET_ACKNOWLEDGE) && isMyAssignment,
    transferRequest: hasPermission(user.permissions, PERMISSIONS.ASSET_TRANSFER_REQUEST),
    maintenance: hasPermission(user.permissions, PERMISSIONS.ASSET_MAINTENANCE_MANAGE),
    update: hasPermission(user.permissions, PERMISSIONS.ASSET_UPDATE),
    dispose: hasPermission(user.permissions, PERMISSIONS.ASSET_DISPOSE),
  };

  const warrantyState =
    asset.warrantyStatus === "expired"
      ? { label: t("warrantyExpired"), tone: "text-critical" }
      : asset.warrantyStatus === "expiring"
        ? { label: t("warrantyExpiring"), tone: "text-amber-600" }
        : asset.warrantyStatus === "active"
          ? { label: t("warrantyActive"), tone: "text-success" }
          : null;

  const specs =
    asset.specifications && typeof asset.specifications === "object" && !Array.isArray(asset.specifications)
      ? Object.entries(asset.specifications as Record<string, unknown>)
      : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-[11px] text-muted">
        <Link href="/assets" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="size-3" /> {t("title")}
        </Link>
        <span>/</span>
        <span className="font-mono">{asset.assetTag}</span>
      </div>

      <PageHeader
        eyebrow={<span className="font-mono">{asset.assetTag}</span>}
        title={asset.name}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <AssetStatusBadge status={asset.status} />
            <AssetConditionBadge condition={asset.condition} />
            <span className="text-[11px] text-muted">
              {asset.category.name}
              {asset.brand || asset.model ? ` · ${[asset.brand, asset.model].filter(Boolean).join(" ")}` : ""}
            </span>
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {permissions.update ? (
              <Button variant="secondary" size="sm" asChild>
                <Link href={`/assets/${asset.id}/edit`}>
                  <Pencil className="size-3.5" /> {tc("edit")}
                </Link>
              </Button>
            ) : null}
            <AssetActionPanel
              assetId={asset.id}
              status={asset.status}
              condition={asset.condition}
              employees={
                lookups?.employees.map((employee) => ({
                  id: employee.id,
                  employeeCode: employee.employeeCode,
                  user: { name: employee.user.name },
                  department: { name: employee.department?.name ?? "—" },
                })) ?? []
              }
              rooms={
                lookups?.rooms.map((room) => ({
                  id: room.id,
                  name: room.name,
                  number: room.number,
                  department: { name: room.department?.name ?? "—" },
                })) ?? []
              }
              pendingAssignmentId={permissions.acknowledge ? pendingAssignment?.id ?? null : null}
              permissions={permissions}
            />
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("overview")}</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList
                items={[
                  { label: t("category"), value: asset.category.name },
                  { label: t("brand"), value: asset.brand ?? "—" },
                  { label: t("model"), value: asset.model ?? "—" },
                  { label: t("serialNumber"), value: asset.serialNumber ? <span className="font-mono text-[11.5px]">{asset.serialNumber}</span> : "—" },
                  { label: t("manufacturer"), value: asset.manufacturer ?? "—" },
                  { label: t("condition"), value: <AssetConditionBadge condition={asset.condition} /> },
                  { label: t("ipAddress"), value: asset.ipAddress ?? "—" },
                  { label: t("macAddress"), value: asset.macAddress ? <span className="font-mono text-[11.5px]">{asset.macAddress}</span> : "—" },
                ]}
              />
              {asset.description ? (
                <p className="mt-3 border-t border-border pt-3 text-[12.5px] leading-6 text-muted">{asset.description}</p>
              ) : null}
              {specs.length ? (
                <div className="mt-3 border-t border-border pt-3">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{t("specifications")}</p>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                    {specs.map(([key, value]) => (
                      <div key={key} className="contents">
                        <dt className="text-muted">{key}</dt>
                        <dd className="font-medium text-foreground">{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("location")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-start gap-2 rounded-md border border-border p-2.5">
                <MapPin className="mt-0.5 size-4 text-muted" />
                <div className="text-[12px]">
                  <p className="font-medium text-foreground">{asset.room ? `${asset.room.number} — ${asset.room.name}` : tc("notProvided")}</p>
                  <p className="text-muted">
                    {[asset.department?.name, asset.wing?.name].filter(Boolean).join(" · ") || tc("notProvided")}
                  </p>
                  {asset.room?.floor ? <p className="text-muted">Floor {asset.room.floor}</p> : null}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("assignment")}</CardTitle>
                <CardDescription>{asset.assignments.length} record(s)</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {asset.assignments.length === 0 ? (
                <p className="py-3 text-center text-xs text-muted">{t("noAssignment")}</p>
              ) : (
                <ol className="space-y-3">
                  {asset.assignments.map((assignment) => (
                    <li key={assignment.id} className="rounded-md border border-border p-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <Avatar name={assignment.employee?.user.name ?? "ICT"} size="sm" />
                          <div>
                            <p className="text-[12px] font-medium text-foreground">
                              {assignment.employee ? (
                                <Link href={`/employees/${assignment.employee.id}`} className="hover:text-primary">
                                  {assignment.employee.user.name}
                                </Link>
                              ) : (
                                tc("notProvided")
                              )}
                            </p>
                            <p className="text-[10.5px] text-muted">
                              {[
                                assignment.room ? `Room ${assignment.room.number}` : null,
                                assignment.department?.name,
                                assignment.wing?.name,
                              ]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </p>
                          </div>
                        </div>
                        <span
                          className={cn(
                            "rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide",
                            assignment.acknowledgementStatus === "ACKNOWLEDGED"
                              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                              : assignment.acknowledgementStatus === "DECLINED"
                                ? "border-rose-300 bg-rose-50 text-rose-800"
                                : "border-amber-300 bg-amber-50 text-amber-900",
                          )}
                        >
                          {assignment.acknowledgementStatus}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[10.5px] text-muted">
                        {assignment.isCurrent ? tc("status") + ": " : ""}
                        {formatDateTime(assignment.assignedAt, locale)}
                        {assignment.endedAt ? ` → ${formatDateTime(assignment.endedAt, locale)}` : ""}
                        {" · "}
                        {assignment.assignedBy.name}
                      </p>
                      {assignment.handoverNotes ? (
                        <p className="mt-1 text-[11.5px] text-muted">{assignment.handoverNotes}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("maintenance")}</CardTitle>
                <CardDescription>{asset.maintenance.length} record(s)</CardDescription>
              </div>
              <Link href="/assets/maintenance" className="text-[11px] text-primary hover:underline">
                {tc("viewAll")}
              </Link>
            </CardHeader>
            <CardContent>
              {asset.maintenance.length === 0 ? (
                <EmptyState icon={MonitorCog} title={t("noMaintenance")} description={tc("noResultsHint")} />
              ) : (
                <ul className="space-y-2.5">
                  {asset.maintenance.map((record) => (
                    <li key={record.id} className="rounded-md border border-border p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[12px] font-medium text-foreground">
                          {record.type} · {formatDate(record.maintenanceDate, locale)}
                        </p>
                        {record.cost ? <span className="text-[11px] tabular text-muted">{formatCurrency(Number(record.cost), locale)}</span> : null}
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-muted">{record.problemDescription}</p>
                      {record.workPerformed ? <p className="mt-1 text-[11px] text-muted">↳ {record.workPerformed}</p> : null}
                      <p className="mt-1 text-[10px] text-muted">
                        {record.technician?.name ?? record.serviceProvider ?? record.createdBy.name}
                        {record.nextMaintenanceDate ? ` · next ${formatDate(record.nextMaintenanceDate, locale)}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("tickets")}</CardTitle>
                <CardDescription>Linked service requests</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {asset.tickets.length === 0 ? (
                <EmptyState icon={TicketCheck} title={t("noTickets")} description={tc("noResultsHint")} />
              ) : (
                <ul className="space-y-2">
                  {asset.tickets.map((ticket) => (
                    <li key={ticket.id}>
                      <Link href={`/tickets/${ticket.id}`} className="flex items-start justify-between gap-2 rounded-md border border-border p-2 transition-colors hover:bg-surface-muted">
                        <span className="min-w-0">
                          <span className="block font-mono text-[10.5px] text-primary">{ticket.ticketNumber}</span>
                          <span className="block truncate text-[12px] font-medium text-foreground">{ticket.title}</span>
                          <span className="block text-[10px] text-muted">{ticket.requester.name} · {ticket.category.name}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <TicketStatusBadge status={ticket.status} />
                          <PriorityBadge priority={ticket.priority} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <AssetPhotoCard
            assetId={asset.id}
            assetName={asset.name}
            categoryCode={asset.category.code}
            categoryName={asset.category.name}
            manufacturer={asset.manufacturer}
            initialImageUrl={asset.imageUrl}
            canUpdate={permissions.update}
          />

          <Card>
            <CardHeader>
              <CardTitle>{t("currentAssignment")}</CardTitle>
            </CardHeader>
            <CardContent>
              {asset.currentAssignee ? (
                <div className="flex items-start gap-3">
                  <Avatar name={asset.currentAssignee.user.name} />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-foreground">
                      <Link href={`/employees/${asset.currentAssignee.id}`} className="hover:text-primary">
                        {asset.currentAssignee.user.name}
                      </Link>
                    </p>
                    <p className="text-[11px] text-muted">
                      {asset.currentAssignee.employeeCode}
                      {asset.currentAssignee.department?.name ? ` · ${asset.currentAssignee.department.name}` : ""}
                    </p>
                    <a href={`mailto:${asset.currentAssignee.user.email}`} className="mt-0.5 block truncate text-[11px] text-primary hover:underline">
                      {asset.currentAssignee.user.email}
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-[12px] text-muted">{t("noAssignment")}</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("financial")}</CardTitle>
            </CardHeader>
            <CardContent>
              <DetailList
                items={[
                  { label: t("purchaseDate"), value: asset.purchaseDate ? formatDate(asset.purchaseDate, locale) : "—" },
                  { label: t("purchasePrice"), value: asset.purchasePrice ? formatCurrency(Number(asset.purchasePrice), locale) : "—" },
                  { label: t("supplier"), value: asset.supplier ?? "—" },
                  { label: t("invoiceNumber"), value: asset.invoiceNumber ?? "—" },
                  { label: t("warrantyStart"), value: asset.warrantyStart ? formatDate(asset.warrantyStart, locale) : "—" },
                  {
                    label: t("warrantyEnd"),
                    value: asset.warrantyEnd ? (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="size-3 text-muted" />
                        {formatDate(asset.warrantyEnd, locale)}
                      </span>
                    ) : (
                      "—"
                    ),
                  },
                ]}
              />
              {warrantyState ? <p className={cn("mt-2 text-[11px] font-medium", warrantyState.tone)}>{warrantyState.label}</p> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>{t("transfers")}</CardTitle>
              <Link href="/assets/transfers" className="text-[11px] text-primary hover:underline">
                {tc("viewAll")}
              </Link>
            </CardHeader>
            <CardContent>
              {asset.transfers.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted">{t("noTransfers")}</p>
              ) : (
                <ul className="space-y-2">
                  {asset.transfers.map((transfer) => (
                    <li key={transfer.id} className="rounded-md border border-border p-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-foreground">
                          <ArrowLeftRight className="size-3 text-muted" />
                          {transfer.fromEmployee?.user.name ?? "—"} → {transfer.toEmployee?.user.name ?? "—"}
                        </span>
                        <TransferStatusBadge status={transfer.status} />
                      </div>
                      <p className="mt-0.5 text-[10px] text-muted">
                        {formatDate(transfer.requestedAt, locale)} · {transfer.requestedBy.name}
                      </p>
                      {transfer.reason ? <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{transfer.reason}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("documents")}</CardTitle>
            </CardHeader>
            <CardContent>
              <FileUploadList
                uploadUrl={`/api/assets/${asset.id}/documents`}
                downloadKind="asset-doc"
                canUpload={permissions.update || permissions.maintenance}
                emptyLabel={tc("noResults")}
                files={asset.documents.map((doc) => ({
                  id: doc.id,
                  name: doc.name,
                  size: doc.size,
                  uploadedBy: doc.uploadedBy,
                  createdAtLabel: formatDate(doc.createdAt, locale),
                }))}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("timeline")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-3 border-l border-border pl-4">
                {asset.disposals.map((disposal) => (
                  <TimelineItem
                    key={disposal.id}
                    icon={<ShieldCheck className="size-3 text-rose-600" />}
                    title={`${t("dispose")} — ${disposal.method ?? ""}`.trim()}
                    detail={`${disposal.reason} · ${disposal.approvedBy.name}`}
                    at={formatDateTime(disposal.disposedAt, locale)}
                  />
                ))}
                {asset.assignments.slice(0, 5).map((assignment) => (
                  <TimelineItem
                    key={assignment.id}
                    icon={<UserRound className="size-3 text-primary" />}
                    title={`Assigned to ${assignment.employee?.user.name ?? "ICT"}`}
                    detail={assignment.acknowledgementStatus}
                    at={formatDateTime(assignment.assignedAt, locale)}
                  />
                ))}
                <TimelineItem
                  icon={<ClipboardList className="size-3 text-primary" />}
                  title="Asset registered"
                  detail={`${asset.category.name} · ICT`}
                  at={formatDateTime(asset.createdAt, locale)}
                />
              </ol>
            </CardContent>
          </Card>

          <div className="flex items-center gap-2 text-[11px] text-muted">
            <History className="size-3.5" /> Last updated {formatDateTime(asset.updatedAt, locale)}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-muted">
            <Wrench className="size-3.5" /> {asset.maintenance.length} maintenance · {asset.tickets.length} tickets
          </div>
        </div>
      </div>
    </div>
  );
}

function TimelineItem({
  icon,
  title,
  detail,
  at,
}: {
  icon: React.ReactNode;
  title: string;
  detail?: string | null;
  at: string;
}) {
  return (
    <li className="relative">
      <span className="absolute -left-[21px] top-0.5 flex size-3 items-center justify-center rounded-full border border-border bg-surface">
        {icon}
      </span>
      <p className="text-[11.5px] font-medium text-foreground">{title}</p>
      {detail ? <p className="text-[10.5px] text-muted">{detail}</p> : null}
      <p className="text-[10px] text-muted">{at}</p>
    </li>
  );
}
