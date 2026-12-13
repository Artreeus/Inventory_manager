import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, Boxes, History, TicketCheck } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS, ROLE_BADGE_STYLES } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getEmployee } from "@/server/services/organisation";
import { formatDate } from "@/lib/format";
import { PageHeader, DetailList, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AssetStatusBadge, PriorityBadge, TicketStatusBadge } from "@/components/domain/badges";
import { EmployeeFormDialog, EmployeeTransferDialog } from "@/components/employees/employee-actions";

export const metadata: Metadata = { title: "Employee profile" };

export default async function EmployeeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission(
    [PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_WING, PERMISSIONS.EMPLOYEE_READ_SELF],
    "/employees",
  );
  const { id } = await params;
  const t = await getTranslations("employees");
  const tc = await getTranslations("common");
  const tr = await getTranslations("roles");
  const locale = await getLocale();

  const employee = await getEmployee(user, id);
  if (!employee) notFound();

  const canManage = hasPermission(user.permissions, PERMISSIONS.EMPLOYEE_MANAGE);
  const canAssignAdminRoles = hasPermission(user.permissions, [PERMISSIONS.USER_MANAGE, PERMISSIONS.ROLE_MANAGE]);
  const targetIsSuperAdmin = employee.user.roles.some((r) => r.role.key === "SUPER_ADMIN");
  const lookups = canManage
    ? await Promise.all([
        prisma.wing.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
        prisma.department.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, wingId: true } }),
        prisma.room.findMany({ where: { isActive: true }, orderBy: { number: "asc" }, select: { id: true, name: true, number: true, departmentId: true } }),
      ])
    : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-[11px] text-muted">
        <Link href="/employees" className="inline-flex items-center gap-1 hover:text-foreground">
          <ArrowLeft className="size-3" /> {t("title")}
        </Link>
        <span>/</span>
        <span className="font-mono">{employee.employeeCode}</span>
      </div>

      <PageHeader
        eyebrow={<span className="font-mono">{employee.employeeCode}</span>}
        title={
          <span className="inline-flex items-center gap-3">
            <Avatar name={employee.user.name} size="lg" />
            <span>{employee.user.name}</span>
          </span>
        }
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            {employee.jobTitle ? <span>{employee.jobTitle}</span> : null}
            {employee.user.roles.map((r) => (
              <Badge key={r.role.key} className={ROLE_BADGE_STYLES[r.role.key]}>
                {tr(r.role.key)}
              </Badge>
            ))}
          </span>
        }
        actions={
          canManage && lookups ? (
            <div className="flex flex-wrap items-center gap-2">
              {canAssignAdminRoles || !targetIsSuperAdmin ? (
                <EmployeeFormDialog
                  employee={employee}
                  wings={lookups[0]}
                  departments={lookups[1]}
                  rooms={lookups[2]}
                  canAssignAdminRoles={canAssignAdminRoles}
                />
              ) : null}
              <EmployeeTransferDialog
                employee={employee}
                wings={lookups[0]}
                departments={lookups[1]}
                rooms={lookups[2]}
              />
            </div>
          ) : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{tc("details")}</CardTitle>
          </CardHeader>
          <CardContent>
            <DetailList
              items={[
                { label: t("employeeCode"), value: <span className="font-mono">{employee.employeeCode}</span> },
                { label: t("email"), value: employee.user.email },
                { label: t("phone"), value: employee.phone ?? employee.user.phone ?? "—" },
                { label: t("wing"), value: employee.wing.name },
                { label: t("department"), value: employee.department.name },
                { label: t("room"), value: employee.room ? `${employee.room.number} · ${employee.room.name}` : "—" },
                { label: t("joinDate"), value: employee.joinDate ? formatDate(employee.joinDate, locale) : "—" },
                { label: t("status"), value: employee.user.status === "ACTIVE" ? t("accountActive") : t("accountInactive") },
              ]}
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Boxes className="size-4 text-muted" /> {t("assets")} ({employee.currentAssets.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {employee.currentAssets.length === 0 ? (
                <EmptyState icon={Boxes} title={t("noAssets")} />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Asset ID</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>{tc("category")}</TableHead>
                      <TableHead>{t("room")}</TableHead>
                      <TableHead>{tc("status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {employee.currentAssets.map((asset) => (
                      <TableRow key={asset.id}>
                        <TableCell className="font-mono text-[11px] font-medium text-primary">
                          <Link href={`/assets/${asset.id}`} className="hover:underline">
                            {asset.assetTag}
                          </Link>
                        </TableCell>
                        <TableCell className="font-medium">{asset.name}</TableCell>
                        <TableCell className="text-muted">{asset.category.name}</TableCell>
                        <TableCell className="text-muted">{asset.room?.number ?? "—"}</TableCell>
                        <TableCell><AssetStatusBadge status={asset.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TicketCheck className="size-4 text-muted" /> {t("openTickets")} ({employee.user.requestedTickets.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {employee.user.requestedTickets.length === 0 ? (
                <EmptyState icon={TicketCheck} title={tc("noResults")} />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ticket</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>{tc("priority")}</TableHead>
                      <TableHead>{tc("status")}</TableHead>
                      <TableHead className="text-right">{tc("submittedAt")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {employee.user.requestedTickets.map((ticket) => (
                      <TableRow key={ticket.id}>
                        <TableCell className="font-mono text-[11px] font-medium text-primary">
                          <Link href={`/tickets/${ticket.id}`} className="hover:underline">
                            {ticket.ticketNumber}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-[260px] truncate">{ticket.title}</TableCell>
                        <TableCell><PriorityBadge priority={ticket.priority} /></TableCell>
                        <TableCell><TicketStatusBadge status={ticket.status} /></TableCell>
                        <TableCell className="text-right text-[11px] text-muted">{formatDate(ticket.submittedAt, locale)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-4 text-muted" /> {tc("history")}
              </CardTitle>
              <CardDescription>{t("transferHint")}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {employee.transferHistory.length === 0 ? (
                <EmptyState icon={History} title={tc("noResults")} />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("effectiveDate")}</TableHead>
                      <TableHead>{tc("from")}</TableHead>
                      <TableHead>{tc("to")}</TableHead>
                      <TableHead>{t("transferReason")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {employee.transferHistory.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="text-[11px] text-muted">{formatDate(item.effectiveDate, locale)}</TableCell>
                        <TableCell className="text-[11.5px]">
                          {item.fromWingName} · {item.fromDepartmentName}
                        </TableCell>
                        <TableCell className="text-[11.5px] font-medium">
                          {item.toWingName} · {item.toDepartmentName}
                        </TableCell>
                        <TableCell className="max-w-[260px] text-[11.5px] text-muted">{item.reason ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
