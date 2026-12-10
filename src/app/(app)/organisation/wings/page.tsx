import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Building2, Landmark, Search } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { listWings } from "@/server/services/organisation";
import { formatNumber } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrgToggleButton, WingDialog } from "@/components/organisation/org-managers";

export const metadata: Metadata = { title: "Wings" };

export default async function WingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission([PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE], "/organisation/wings");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const highlight = typeof params.highlight === "string" ? params.highlight : undefined;

  const t = await getTranslations("org");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const wings = await listWings(q);
  const canManage = hasPermission(user.permissions, PERMISSIONS.ORG_MANAGE);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t("overview")}
        title={t("wingsTitle")}
        description={t("wingsSubtitle")}
        actions={canManage ? <WingDialog /> : undefined}
      />

      <Card>
        <div className="border-b border-border p-3">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input name="q" defaultValue={q} placeholder={tc("search")} className="h-8 pl-8 text-xs" />
            </div>
            <Button type="submit" size="sm" variant="secondary">
              {tc("search")}
            </Button>
          </form>
        </div>

        <CardContent className="p-0">
          {wings.length === 0 ? (
            <EmptyState icon={Landmark} title={tc("noResults")} description={tc("noResultsHint")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("code")}</TableHead>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("departments")}</TableHead>
                  <TableHead>{t("employeeCount")}</TableHead>
                  <TableHead>{t("assetCount")}</TableHead>
                  <TableHead>{tc("status")}</TableHead>
                  {canManage ? <TableHead className="text-right">{tc("actions")}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {wings.map((wing) => (
                  <TableRow key={wing.id} className={highlight === wing.id ? "bg-accent/50" : undefined}>
                    <TableCell className="font-mono text-[11.5px] font-medium text-muted">{wing.code}</TableCell>
                    <TableCell>
                      <Link href={`/organisation/departments?wingId=${wing.id}`} className="font-medium text-foreground hover:text-primary">
                        {wing.name}
                      </Link>
                      {wing.description ? <p className="text-[11px] text-muted">{wing.description}</p> : null}
                    </TableCell>
                    <TableCell className="tabular">
                      <Link href={`/organisation/departments?wingId=${wing.id}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                        <Building2 className="size-3" /> {formatNumber(wing._count.departments, locale)}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular">{formatNumber(wing._count.employees, locale)}</TableCell>
                    <TableCell className="tabular">
                      {formatNumber(wing._count.assets, locale)}
                      {wing.openTickets > 0 ? <span className="ml-2 text-[10.5px] text-amber-700">({wing.openTickets} open req)</span> : null}
                    </TableCell>
                    <TableCell>
                      <Badge className={wing.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-neutral-200 bg-neutral-100 text-neutral-600"}>
                        {wing.isActive ? t("active") : t("inactive")}
                      </Badge>
                    </TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <WingDialog wing={wing} />
                          <OrgToggleButton kind="wing" id={wing.id} isActive={wing.isActive} />
                        </div>
                      </TableCell>
                    ) : null}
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
