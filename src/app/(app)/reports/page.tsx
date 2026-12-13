import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Boxes, ChartNoAxesCombined, ChartSpline, ShieldAlert, TicketCheck, Wrench } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { getDashboardData } from "@/server/services/dashboard";
import { formatCurrency, formatNumber } from "@/lib/format";
import { PageHeader, MetricCard } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Reports" };

const ASSET_LINKS = [
  { type: "register", key: "assetRegister" },
  { type: "wing", key: "wingInventory" },
  { type: "department", key: "departmentInventory" },
  { type: "room", key: "roomInventory" },
  { type: "employee", key: "employeeInventory" },
  { type: "category", key: "categoryInventory" },
  { type: "faulty", key: "faultyAssets" },
  { type: "maintenance", key: "maintenanceReport" },
  { type: "warranty", key: "warrantyReport" },
  { type: "transfers", key: "transferReport" },
  { type: "retired", key: "retiredReport" },
] as const;

const SERVICE_LINKS = [
  { type: "all", key: "allRequisitions" },
  { type: "pending", key: "pendingReport" },
  { type: "completed", key: "completedReport" },
  { type: "overdue", key: "overdueReport" },
  { type: "technician", key: "technicianPerformance" },
  { type: "wing", key: "wingRequests" },
  { type: "category", key: "categoryRequests" },
  { type: "priority", key: "priorityRequests" },
  { type: "response", key: "responseTime" },
  { type: "resolution", key: "resolutionTime" },
  { type: "sla", key: "slaReport" },
] as const;

export default async function ReportsHubPage() {
  const user = await requirePermission(
    [PERMISSIONS.REPORT_EXPORT, PERMISSIONS.REPORT_ASSET, PERMISSIONS.REPORT_SERVICE, PERMISSIONS.REPORT_WING],
    "/reports",
  );
  const t = await getTranslations("reports");
  const td = await getTranslations("dashboard");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const data = await getDashboardData(user);
  const m = data.metrics;
  const canAsset = hasPermission(user.permissions, [PERMISSIONS.REPORT_ASSET, PERMISSIONS.REPORT_WING]);
  const canService = hasPermission(user.permissions, [PERMISSIONS.REPORT_SERVICE, PERMISSIONS.REPORT_WING]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={tc("overview")}
        title={t("title")}
        description={t("subtitle")}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label={td("metrics.totalAssets")} value={formatNumber(m.totalAssets, locale)} icon={Boxes} tone="blue" href="/reports/assets?type=register" />
        <MetricCard label={td("metrics.assetValue")} value={formatCurrency(m.assetValue, locale)} icon={Wrench} tone="indigo" href="/reports/assets?type=wing" />
        <MetricCard label={td("metrics.totalTickets")} value={formatNumber(m.totalTickets, locale)} icon={TicketCheck} tone="amber" href="/reports/service?type=all" />
        <MetricCard
          label={td("metrics.slaCompliance")}
          value={m.slaCompliance === null ? "—" : `${m.slaCompliance}%`}
          icon={ShieldAlert}
          tone={m.slaCompliance !== null && m.slaCompliance < 85 ? "red" : "green"}
          href="/reports/service?type=sla"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {canAsset ? (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ChartNoAxesCombined className="size-4 text-primary" /> {t("assetReports")}
                </CardTitle>
                <CardDescription>{t("exportRespectsScope")}</CardDescription>
              </div>
              <Button variant="secondary" size="sm" asChild>
                <Link href="/reports/assets">
                  {tc("viewAll")} <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="grid gap-1.5 sm:grid-cols-2">
              {ASSET_LINKS.map((item) => (
                <Link
                  key={item.type}
                  href={`/reports/assets?type=${item.type}`}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted"
                >
                  <span>{t(item.key)}</span>
                  <ArrowRight className="size-3.5 text-muted" />
                </Link>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {canService ? (
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ChartSpline className="size-4 text-primary" /> {t("serviceReports")}
                </CardTitle>
                <CardDescription>{t("exportRespectsScope")}</CardDescription>
              </div>
              <Button variant="secondary" size="sm" asChild>
                <Link href="/reports/service">
                  {tc("viewAll")} <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="grid gap-1.5 sm:grid-cols-2">
              {SERVICE_LINKS.map((item) => (
                <Link
                  key={item.type}
                  href={`/reports/service?type=${item.type}`}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-[12.5px] font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted"
                >
                  <span>{t(item.key)}</span>
                  <ArrowRight className="size-3.5 text-muted" />
                </Link>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
