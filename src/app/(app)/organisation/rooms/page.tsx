import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { DoorOpen, Search } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { listRooms } from "@/server/services/organisation";
import { formatNumber } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OrgToggleButton, RoomDialog } from "@/components/organisation/org-managers";

export const metadata: Metadata = { title: "Rooms" };

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission([PERMISSIONS.ORG_READ, PERMISSIONS.ORG_MANAGE], "/organisation/rooms");
  const params = await searchParams;
  const wingId = typeof params.wingId === "string" ? params.wingId : undefined;
  const departmentId = typeof params.departmentId === "string" ? params.departmentId : undefined;
  const q = typeof params.q === "string" ? params.q : undefined;
  const highlight = typeof params.highlight === "string" ? params.highlight : undefined;

  const t = await getTranslations("org");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const { items, wings, departments } = await listRooms({ wingId, departmentId, q });
  const canManage = hasPermission(user.permissions, PERMISSIONS.ORG_MANAGE);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t("overview")}
        title={t("roomsTitle")}
        description={t("roomsSubtitle")}
        actions={canManage ? <RoomDialog departments={departments} /> : undefined}
      />

      <Card>
        <div className="border-b border-border p-3">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input name="q" defaultValue={q} placeholder={tc("search")} className="h-8 pl-8 text-xs" />
            </div>
            <Select name="wingId" defaultValue={wingId ?? ""} className="h-8 w-auto min-w-[150px] text-xs">
              <option value="">{tc("all")} · {t("wings")}</option>
              {wings.map((wing) => (
                <option key={wing.id} value={wing.id}>
                  {wing.name}
                </option>
              ))}
            </Select>
            <Select name="departmentId" defaultValue={departmentId ?? ""} className="h-8 w-auto min-w-[170px] text-xs">
              <option value="">{tc("all")} · {t("departments")}</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.wing.name} · {dept.name}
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
            <EmptyState icon={DoorOpen} title={tc("noResults")} description={tc("noResultsHint")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("room")}</TableHead>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("wing")} · {t("department")}</TableHead>
                  <TableHead>{t("building")} / {t("floor")}</TableHead>
                  <TableHead>{t("employeeCount")}</TableHead>
                  <TableHead>{t("assetCount")}</TableHead>
                  <TableHead>{tc("status")}</TableHead>
                  {canManage ? <TableHead className="text-right">{tc("actions")}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((room) => (
                  <TableRow key={room.id} className={highlight === room.id ? "bg-accent/50" : undefined}>
                    <TableCell className="font-mono text-[11.5px] font-medium text-primary">{room.number}</TableCell>
                    <TableCell className="font-medium text-foreground">{room.name}</TableCell>
                    <TableCell className="text-muted">
                      {room.department.wing.name} · {room.department.name}
                    </TableCell>
                    <TableCell className="text-muted">
                      {[room.building, room.floor].filter(Boolean).join(" · ") || "—"}
                    </TableCell>
                    <TableCell className="tabular">{formatNumber(room._count.employees, locale)}</TableCell>
                    <TableCell className="tabular">{formatNumber(room._count.assets, locale)}</TableCell>
                    <TableCell>
                      <Badge className={room.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-neutral-200 bg-neutral-100 text-neutral-600"}>
                        {room.isActive ? t("active") : t("inactive")}
                      </Badge>
                    </TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <RoomDialog room={room} departments={departments} />
                          <OrgToggleButton kind="room" id={room.id} isActive={room.isActive} />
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
