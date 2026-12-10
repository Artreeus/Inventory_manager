import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Search, UserCog } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS, ROLE_BADGE_STYLES, ROLE_DEFINITIONS } from "@/lib/permissions";
import { listUsers } from "@/server/services/admin";
import { formatRelativeTime } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Pagination } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserFormDialog, UserRowActions } from "@/components/admin/users-manager";

export const metadata: Metadata = { title: "User accounts" };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requirePermission(PERMISSIONS.USER_MANAGE, "/users");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const status = typeof params.status === "string" ? params.status : undefined;
  const role = typeof params.role === "string" ? params.role : undefined;
  const page = typeof params.page === "string" ? params.page : undefined;

  const t = await getTranslations("users");
  const tc = await getTranslations("common");
  const tr = await getTranslations("roles");
  const locale = await getLocale();

  const data = await listUsers({ q, status, role, page });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={tc("showing", { from: data.items.length ? (data.page - 1) * 20 + 1 : 0, to: (data.page - 1) * 20 + data.items.length, total: data.total })}
        title={t("title")}
        description={t("subtitle")}
        actions={<UserFormDialog />}
      />

      <Card>
        <div className="border-b border-border p-3">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} className="h-8 pl-8 text-xs" />
            </div>
            <Select name="role" defaultValue={role ?? ""} className="h-8 w-auto min-w-[150px] text-xs">
              <option value="">{tc("all")} · {t("roles")}</option>
              {ROLE_DEFINITIONS.map((r) => (
                <option key={r.key} value={r.key}>{tr(r.key)}</option>
              ))}
            </Select>
            <Select name="status" defaultValue={status ?? ""} className="h-8 w-auto min-w-[130px] text-xs">
              <option value="">{tc("all")} · {t("status")}</option>
              <option value="ACTIVE">{t("active")}</option>
              <option value="INACTIVE">{t("inactive")}</option>
              <option value="SUSPENDED">{t("suspended")}</option>
            </Select>
            <Button type="submit" size="sm" variant="secondary">{tc("apply")}</Button>
          </form>
        </div>

        <CardContent className="p-0">
          {data.items.length === 0 ? (
            <EmptyState icon={UserCog} title={tc("noResults")} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("name")}</TableHead>
                    <TableHead>{t("roles")}</TableHead>
                    <TableHead>{t("status")}</TableHead>
                    <TableHead>{t("lastLogin")}</TableHead>
                    <TableHead className="text-right">{tc("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={u.name} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">{u.name}</p>
                            <p className="truncate text-[11px] text-muted">
                              {u.email}
                              {u.employeeProfile ? (
                                <>
                                  {" · "}
                                  <Link href={`/employees/${u.employeeProfile.id}`} className="text-primary hover:underline">
                                    {u.employeeProfile.employeeCode}
                                  </Link>
                                </>
                              ) : null}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <Badge key={r.role.key} className={ROLE_BADGE_STYLES[r.role.key]}>
                              {tr(r.role.key)}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            u.status === "ACTIVE"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : u.status === "SUSPENDED"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-neutral-200 bg-neutral-100 text-neutral-600"
                          }
                        >
                          {u.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[11px] text-muted">
                        {u.lastLoginAt ? formatRelativeTime(u.lastLoginAt, locale) : tc("never")}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <UserFormDialog user={u} />
                          <UserRowActions userId={u.id} status={u.status} isSelf={u.id === actor.id} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={data.page} pageCount={data.pageCount} basePath="/users" query={{ q, status, role }} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
