import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Search, Users } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS, ROLE_BADGE_STYLES } from "@/lib/permissions";
import { listEmployees } from "@/server/services/organisation";
import { formatNumber } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Pagination } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmployeeFormDialog } from "@/components/employees/employee-actions";

export const metadata: Metadata = { title: "Employee directory" };

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission(
    [PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_WING, PERMISSIONS.EMPLOYEE_READ_SELF],
    "/employees",
  );
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const wingId = typeof params.wingId === "string" ? params.wingId : undefined;
  const departmentId = typeof params.departmentId === "string" ? params.departmentId : undefined;
  const status = typeof params.status === "string" ? params.status : undefined;
  const page = typeof params.page === "string" ? params.page : undefined;

  const t = await getTranslations("employees");
  const tc = await getTranslations("common");
  const tr = await getTranslations("roles");
  const locale = await getLocale();

  const data = await listEmployees(user, { q, wingId, departmentId, status, page });
  const canManage = hasPermission(user.permissions, PERMISSIONS.EMPLOYEE_MANAGE);
  const canAssignAdminRoles = hasPermission(user.permissions, [PERMISSIONS.USER_MANAGE, PERMISSIONS.ROLE_MANAGE]);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={tc("showing", { from: data.items.length ? (data.page - 1) * 20 + 1 : 0, to: (data.page - 1) * 20 + data.items.length, total: data.total })}
        title={t("title")}
        description={t("subtitle")}
        actions={
          canManage ? (
            <EmployeeFormDialog
              wings={data.lookups.wings}
              departments={data.lookups.departments}
              rooms={data.lookups.rooms}
              canAssignAdminRoles={canAssignAdminRoles}
            />
          ) : undefined
        }
      />

      <Card>
        <div className="border-b border-border p-3">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} className="h-8 pl-8 text-xs" />
            </div>
            <Select name="wingId" defaultValue={wingId ?? ""} className="h-8 w-auto min-w-[150px] text-xs">
              <option value="">{tc("all")} · {t("wing")}</option>
              {data.lookups.wings.map((wing) => (
                <option key={wing.id} value={wing.id}>
                  {wing.name}
                </option>
              ))}
            </Select>
            <Select name="departmentId" defaultValue={departmentId ?? ""} className="h-8 w-auto min-w-[160px] text-xs">
              <option value="">{tc("all")} · {t("department")}</option>
              {data.lookups.departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </Select>
            <Select name="status" defaultValue={status ?? ""} className="h-8 w-auto min-w-[130px] text-xs">
              <option value="">{tc("all")} · {t("status")}</option>
              <option value="ACTIVE">{t("accountActive")}</option>
              <option value="INACTIVE">{t("accountInactive")}</option>
            </Select>
            <Button type="submit" size="sm" variant="secondary">
              {tc("apply")}
            </Button>
          </form>
        </div>

        <CardContent className="p-0">
          {data.items.length === 0 ? (
            <EmptyState icon={Users} title={tc("noResults")} description={tc("noResultsHint")} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("employeeCode")}</TableHead>
                    <TableHead>{t("name")}</TableHead>
                    <TableHead>{t("wing")} · {t("department")}</TableHead>
                    <TableHead>{t("roles")}</TableHead>
                    <TableHead>{t("assets")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((emp) => (
                    <TableRow key={emp.id}>
                      <TableCell className="font-mono text-[11px] font-medium text-primary">
                        <Link href={`/employees/${emp.id}`} className="hover:underline">
                          {emp.employeeCode}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={emp.user.name} size="sm" />
                          <div className="min-w-0">
                            <Link href={`/employees/${emp.id}`} className="block truncate font-medium text-foreground hover:text-primary">
                              {emp.user.name}
                            </Link>
                            <p className="truncate text-[11px] text-muted">
                              {emp.jobTitle ? `${emp.jobTitle} · ` : ""}{emp.user.email}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-[12px] text-foreground">{emp.wing.name}</p>
                        <p className="text-[11px] text-muted">
                          {emp.department.name}{emp.room ? ` · ${emp.room.number}` : ""}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {emp.user.roles.map((r) => (
                            <Badge key={r.role.key} className={ROLE_BADGE_STYLES[r.role.key]}>
                              {tr(r.role.key)}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="tabular text-[12px]">
                        {formatNumber(emp._count.currentAssets, locale)}
                        {emp.openTickets > 0 ? <span className="ml-2 text-[10.5px] text-amber-700">({emp.openTickets} req)</span> : null}
                      </TableCell>
                      <TableCell>
                        <Badge className={emp.user.status === "ACTIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-neutral-200 bg-neutral-100 text-neutral-600"}>
                          {emp.user.status === "ACTIVE" ? t("accountActive") : t("accountInactive")}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={data.page} pageCount={data.pageCount} basePath="/employees" query={{ q, wingId, departmentId, status }} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
