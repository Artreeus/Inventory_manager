import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { FileBarChart } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { ASSET_STATUSES } from "@/lib/constants";
import { ASSET_REPORT_TYPES, getAssetReportData, getReportFilters, REPORT_DISPLAY_LIMIT } from "@/server/services/reports";
import { formatDateTime, formatNumber } from "@/lib/format";
import { PageHeader, EmptyState, MetricCard } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarSeriesChart } from "@/components/charts/chart-kit";
import { ReportToolbar } from "@/components/reports/report-toolbar";

export const metadata: Metadata = { title: "Asset reports" };

const TYPE_LABEL_KEYS: Record<string, string> = {
  register: "assetRegister",
  wing: "wingInventory",
  department: "departmentInventory",
  room: "roomInventory",
  employee: "employeeInventory",
  category: "categoryInventory",
  faulty: "faultyAssets",
  maintenance: "maintenanceReport",
  warranty: "warrantyReport",
  transfers: "transferReport",
  retired: "retiredReport",
};

export default async function AssetReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission([PERMISSIONS.REPORT_ASSET, PERMISSIONS.REPORT_WING], "/reports/assets");
  const params = await searchParams;
  const type = typeof params.type === "string" && ASSET_REPORT_TYPES.includes(params.type as never) ? params.type : "register";
  const wingId = typeof params.wingId === "string" ? params.wingId : undefined;
  const categoryId = typeof params.categoryId === "string" ? params.categoryId : undefined;
  const status = typeof params.status === "string" ? params.status : undefined;
  const from = typeof params.from === "string" ? params.from : undefined;
  const to = typeof params.to === "string" ? params.to : undefined;

  const t = await getTranslations("reports");
  const tc = await getTranslations("common");
  const ts = await getTranslations("status.asset");
  const locale = await getLocale();

  const [report, filters] = await Promise.all([
    getAssetReportData(user, { type, wingId, categoryId, status, from, to }),
    getReportFilters(),
  ]);
  const canExport = hasPermission(user.permissions, PERMISSIONS.REPORT_EXPORT);

  return (
    <div className="space-y-4">
      <div className="print-only border-b border-border pb-3">
        <p className="text-base font-semibold">{report.title}</p>
        <p className="text-xs text-muted">{t("generated", { date: formatDateTime(new Date(), locale) })}</p>
      </div>

      <PageHeader
        eyebrow={t("assetReports")}
        title={t(TYPE_LABEL_KEYS[type] ?? "assetRegister")}
        description={t("exportRespectsScope")}
        actions={
          <ReportToolbar
            domain="assets"
            type={type}
            query={{ wingId, categoryId, status, from, to }}
            canExport={canExport}
          />
        }
      />

      <div className="no-print flex flex-wrap gap-1.5">
        {ASSET_REPORT_TYPES.map((rt) => (
          <Link
            key={rt}
            href={`/reports/assets?type=${rt}`}
            className={`inline-flex h-7 items-center rounded-md border px-2.5 text-[11.5px] font-medium transition-colors ${
              rt === type
                ? "border-primary bg-primary text-white"
                : "border-border bg-surface text-muted hover:border-border-strong hover:text-foreground"
            }`}
          >
            {t(TYPE_LABEL_KEYS[rt])}
          </Link>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {report.summary.map((item) => (
          <MetricCard
            key={item.label}
            label={item.label}
            value={typeof item.value === "number" ? formatNumber(item.value, locale) : item.value}
          />
        ))}
      </div>

      <Card className="no-print">
        <form method="get" className="flex flex-wrap items-end gap-2 p-3">
          <input type="hidden" name="type" value={type} />
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-muted">{t("filterWing")}</label>
            <Select name="wingId" defaultValue={wingId ?? ""} className="h-8 w-auto min-w-[140px] text-xs">
              <option value="">{tc("all")}</option>
              {filters.wings.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-muted">{t("filterCategory")}</label>
            <Select name="categoryId" defaultValue={categoryId ?? ""} className="h-8 w-auto min-w-[150px] text-xs">
              <option value="">{tc("all")}</option>
              {filters.assetCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-muted">{tc("status")}</label>
            <Select name="status" defaultValue={status ?? ""} className="h-8 w-auto min-w-[130px] text-xs">
              <option value="">{tc("all")}</option>
              {ASSET_STATUSES.map((s) => (
                <option key={s} value={s}>{ts(s)}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-muted">{tc("from")}</label>
            <Input name="from" type="date" defaultValue={from} className="h-8 w-auto text-xs" />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-medium text-muted">{tc("to")}</label>
            <Input name="to" type="date" defaultValue={to} className="h-8 w-auto text-xs" />
          </div>
          <Button type="submit" size="sm" variant="primary">{t("runReport")}</Button>
          <Button type="button" size="sm" variant="ghost" asChild>
            <Link href={`/reports/assets?type=${type}`}>{tc("reset")}</Link>
          </Button>
        </form>
      </Card>

      {report.chart.length > 0 ? (
        <Card className="print-card">
          <CardHeader>
            <CardTitle>{t("summary")}</CardTitle>
          </CardHeader>
          <CardContent>
            <BarSeriesChart data={report.chart} height={210} />
          </CardContent>
        </Card>
      ) : null}

      <Card className="print-card">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>{t("rows", { count: report.rows.length })}</CardTitle>
          <span className="text-[11px] text-muted">{t("generated", { date: formatDateTime(new Date(), locale) })}</span>
        </CardHeader>
        {report.rows.length > REPORT_DISPLAY_LIMIT ? (
          <p className="px-5 pb-3 text-xs text-muted">{t("displayedRows", { count: REPORT_DISPLAY_LIMIT, total: report.rows.length })}</p>
        ) : null}
        <CardContent className="p-0">
          {report.rows.length === 0 ? (
            <EmptyState icon={FileBarChart} title={t("noData")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {report.columns.map((col) => (
                    <TableHead key={col.key}>{col.label}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.rows.slice(0, REPORT_DISPLAY_LIMIT).map((row, index) => (
                  <TableRow key={index}>
                    {report.columns.map((col) => (
                      <TableCell key={col.key} className={typeof row[col.key] === "number" ? "tabular" : undefined}>
                        {typeof row[col.key] === "number" ? formatNumber(row[col.key] as number, locale) : row[col.key]}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
