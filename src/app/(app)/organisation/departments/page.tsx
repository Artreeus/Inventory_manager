import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Building2, DoorOpen, Search } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { listDepartments } from "@/server/services/organisation";
import { formatNumber } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DepartmentDialog, OrgToggleButton } from "@/components/organisation/org-managers";

export const metadata: Metadata = { title: "Departments" };

export default async function DepartmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission([PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE], "/organisation/departments");
  const params = await searchParams;
  const wingId = typeof params.wingId === "string" ? params.wingId : undefined;
  const q = typeof params.q === "string" ? params.q : undefined;
  const highlight = typeof params.highlight === "string" ? params.highlight : undefined;

  const t = await getTranslations("org");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const { items, wings } = await listDepartments({ wingId, q });
  const canManage = hasPermission(user.permissions, PERMISSIONS.ORG_MANAGE);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t("overview")}
        title={t("departmentsTitle")}
        description={t("departmentsSubtitle")}
        actions={canManage ? <DepartmentDialog wings={wings} /> : undefined}
      />

      <Card>
        <div className="border-b border-border p-3">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input name="q" defaultValue={q} placeholder={tc("search")} className="h-8 pl-8 text-xs" />
            </div>
            <Select name="wingId" defaultValue={wingId ?? ""} className="h-8 w-auto min-w-[160px] text-xs">
              <option value="">{tc("all")} · {t("wings")}</option>
              {wings.map((wing) => (
                <option key={wing.id} value={wing.id}>
                  {wing.name}
                </option>
              ))}
            </Select>
            <Button type="submit" size="sm" variant="secondary">
              {tc("apply")}
            </Button>
          </form>
        </div>

        <CardContent className="p-0">
          {items.length === 0 ? (
            <EmptyState icon={Building2} title={tc("noResults")} description={tc("noResultsHint")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("code")}</TableHead>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("wing")}</TableHead>
                  <TableHead>{t("roomCount")}</TableHead>
                  <TableHead>{t("employeeCount")}</TableHead>
                  <TableHead>{t("assetCount")}</TableHead>
                  <TableHead>{tc("status")}</TableHead>
                  {canManage ? <TableHead className="text-right">{tc("actions")}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((dept) => (
                  <TableRow key={dept.id} className={highlight === dept.id ? "bg-accent/50" : undefined}>
                    <TableCell className="font-mono text-[11px] font-medium text-muted">{dept.code}</TableCell>
                    <TableCell>
                      <Link href={`/organisation/rooms?departmentId=${dept.id}`} className="font-medium text-foreground hover:text-primary">
                        {dept.name}
                      </Link>
                      {dept.description ? <p className="text-[11px] text-muted">{dept.description}</p> : null}
                    </TableCell>
                    <TableCell className="text-muted">{dept.wing.name}</TableCell>
                    <TableCell className="tabular">
                      <Link href={`/organisation/rooms?departmentId=${dept.id}`} className="inline-flex items-center gap-1 text-primary hover:underline">
                        <DoorOpen className="size-3" /> {formatNumber(dept._count.rooms, locale)}
                      </Link>
                    </TableCell>
                    <TableCell className="tabular">{formatNumber(dept._count.employees, locale)}</TableCell>
                    <TableCell className="tabular">{formatNumber(dept._count.assets, locale)}</TableCell>
                    <TableCell>
                      <Badge className={dept.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-neutral-200 bg-neutral-100 text-neutral-600"}>
                        {dept.isActive ? t("active") : t("inactive")}
                      </Badge>
                    </TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <DepartmentDialog department={dept} wings={wings} />
                          <OrgToggleButton kind="department" id={dept.id} isActive={dept.isActive} />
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
