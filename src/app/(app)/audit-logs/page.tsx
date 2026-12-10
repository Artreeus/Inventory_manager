import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Lock, ScrollText, Search } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { listAuditLogs } from "@/server/services/admin";
import { formatDateTime } from "@/lib/format";
import { PageHeader, EmptyState, InfoBanner } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Audit trail" };

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission(PERMISSIONS.AUDIT_READ, "/audit-logs");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : undefined;
  const action = typeof params.action === "string" ? params.action : undefined;
  const entityType = typeof params.entityType === "string" ? params.entityType : undefined;
  const from = typeof params.from === "string" ? params.from : undefined;
  const to = typeof params.to === "string" ? params.to : undefined;
  const page = typeof params.page === "string" ? params.page : undefined;

  const t = await getTranslations("audit");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const data = await listAuditLogs({ q, action, entityType, from, to, page });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={tc("showing", { from: data.items.length ? (data.page - 1) * 25 + 1 : 0, to: (data.page - 1) * 25 + data.items.length, total: data.total })}
        title={t("title")}
        description={t("subtitle")}
      />

      <InfoBanner tone="neutral" icon={Lock}>
        {t("securityNotice")}
      </InfoBanner>

      <Card>
        <div className="border-b border-border p-3">
          <form method="get" className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
              <Input name="q" defaultValue={q} placeholder={t("searchPlaceholder")} className="h-8 pl-8 text-xs" />
            </div>
            <Select name="action" defaultValue={action ?? ""} className="h-8 w-auto min-w-[150px] text-xs">
              <option value="">{tc("all")} · {t("action")}</option>
              {data.actions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </Select>
            <Select name="entityType" defaultValue={entityType ?? ""} className="h-8 w-auto min-w-[140px] text-xs">
              <option value="">{tc("all")} · {t("entity")}</option>
              {data.entityTypes.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </Select>
            <Input name="from" type="date" defaultValue={from} className="h-8 w-auto text-xs" />
            <Input name="to" type="date" defaultValue={to} className="h-8 w-auto text-xs" />
            <Button type="submit" size="sm" variant="secondary">{tc("apply")}</Button>
          </form>
        </div>

        <CardContent className="p-0">
          {data.items.length === 0 ? (
            <EmptyState icon={ScrollText} title={t("empty")} />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("timestamp")}</TableHead>
                    <TableHead>{t("actor")}</TableHead>
                    <TableHead>{t("action")}</TableHead>
                    <TableHead>{t("entity")}</TableHead>
                    <TableHead>{t("summary")}</TableHead>
                    <TableHead>{t("ipAddress")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap font-mono text-[11px] text-muted">
                        {formatDateTime(log.createdAt, locale)}
                      </TableCell>
                      <TableCell>
                        <p className="text-[12px] font-medium text-foreground">{log.actorName ?? "System"}</p>
                        {log.actor?.email ? <p className="text-[10.5px] text-muted">{log.actor.email}</p> : null}
                      </TableCell>
                      <TableCell>
                        <Badge className="border-border bg-surface-muted font-mono text-[10px] text-foreground">
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-muted">
                        {log.entityType}{log.entityId ? ` · ${log.entityId.slice(0, 10)}` : ""}
                      </TableCell>
                      <TableCell className="max-w-[360px]">
                        <p className="text-[12px] text-foreground">{log.summary ?? "—"}</p>
                        {log.before || log.after ? (
                          <details className="mt-1 text-[10.5px] text-muted">
                            <summary className="cursor-pointer hover:text-foreground">{t("changes")}</summary>
                            <pre className="mt-1 overflow-x-auto rounded bg-surface-muted p-1.5 font-mono text-[10px]">
                              {JSON.stringify({ before: log.before, after: log.after }, null, 2)}
                            </pre>
                          </details>
                        ) : null}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-muted">{log.ipAddress ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Pagination page={data.page} pageCount={data.pageCount} basePath="/audit-logs" query={{ q, action, entityType, from, to }} />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
