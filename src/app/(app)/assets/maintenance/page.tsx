import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Filter, MonitorCog, Search, Wallet } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { listMaintenance } from "@/server/services/assets";
import { formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { PageHeader, EmptyState, MetricCard } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";

export const metadata: Metadata = { title: "Asset maintenance" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MaintenancePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission([PERMISSIONS.ASSET_MAINTENANCE_MANAGE, PERMISSIONS.ASSET_READ], "/assets/maintenance");
  const t = await getTranslations("assets");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const raw = await searchParams;

  const params = { q: first(raw.q), status: first(raw.status), page: first(raw.page) };
  const data = await listMaintenance(user, params);

  return (
    <div className="space-y-4">
      <PageHeader title={t("maintenance")} description="Preventive and corrective maintenance history across the estate." />

      <div className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Records" value={formatNumber(data.total, locale)} icon={MonitorCog} tone="blue" />
        <MetricCard label="Maintenance spend" value={formatCurrency(data.totalSpend, locale)} icon={Wallet} tone="amber" />
        <MetricCard label="This page" value={formatNumber(data.items.length, locale)} icon={MonitorCog} />
      </div>

      <Card className="overflow-hidden">
        <form action="/assets/maintenance" className="flex flex-wrap items-end gap-2 border-b border-border bg-surface-muted/40 px-3 py-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input name="q" defaultValue={params.q} placeholder={t("searchPlaceholder")} className="h-8 pl-8 text-xs" />
          </div>
          <Select name="status" defaultValue={params.status ?? ""} className="h-8 w-auto text-xs">
            <option value="">{tc("all")} — {tc("status")}</option>
            {["OPEN", "COMPLETED", "CANCELLED"].map((status) => (
              <option key={status} value={status}>
                {status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
          <Button type="submit" size="sm" variant="secondary">
            <Filter className="size-3.5" /> {tc("apply")}
          </Button>
          <Button type="button" size="sm" variant="ghost" asChild>
            <Link href="/assets/maintenance">{tc("reset")}</Link>
          </Button>
        </form>

        {data.items.length === 0 ? (
          <EmptyState icon={MonitorCog} title={t("noMaintenance")} description={tc("noResultsHint")} />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("assetTag")}</TableHead>
                    <TableHead>{t("maintenanceType")}</TableHead>
                    <TableHead>{t("problemDescription")}</TableHead>
                    <TableHead>{t("technician")}</TableHead>
                    <TableHead className="text-right">{t("cost")}</TableHead>
                    <TableHead className="text-right">{t("maintenanceDate")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>
                        <Link href={`/assets/${record.asset.id}`} className="font-mono text-[11px] font-medium text-primary hover:underline">
                          {record.asset.assetTag}
                        </Link>
                        <p className="max-w-[180px] truncate text-[11px] text-muted">{record.asset.name}</p>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[11.5px]">{record.type}</TableCell>
                      <TableCell className="max-w-[320px]">
                        <p className="line-clamp-2 text-[12px] text-foreground">{record.problemDescription}</p>
                        {record.workPerformed ? <p className="line-clamp-1 text-[10.5px] text-muted">{record.workPerformed}</p> : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[11.5px] text-muted">
                        {record.technician?.name ?? record.serviceProvider ?? record.createdBy.name}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right text-[11px] tabular">
                        {record.cost ? formatCurrency(Number(record.cost), locale) : "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right text-[10.5px] text-muted">{formatDate(record.maintenanceDate, locale)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <Pagination page={data.page} pageCount={data.pageCount} basePath="/assets/maintenance" query={{ ...params }} />
          </>
        )}
      </Card>
    </div>
  );
}
