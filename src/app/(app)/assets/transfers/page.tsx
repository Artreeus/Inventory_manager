import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeftRight, Filter, Search } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { listTransfers } from "@/server/services/assets";
import { formatDateTime, formatNumber } from "@/lib/format";
import { TRANSFER_STATUSES } from "@/lib/constants";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { TransferStatusBadge } from "@/components/domain/badges";
import { TransferDecisionActions } from "@/components/assets/transfer-actions";

export const metadata: Metadata = { title: "Asset transfers" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function TransfersPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission(
    [PERMISSIONS.ASSET_TRANSFER_REQUEST, PERMISSIONS.ASSET_TRANSFER_APPROVE, PERMISSIONS.ASSET_READ],
    "/assets/transfers",
  );
  const t = await getTranslations("assets");
  const tc = await getTranslations("common");
  const locale = await getLocale();
  const raw = await searchParams;

  const params = {
    status: first(raw.status),
    q: first(raw.q),
    page: first(raw.page),
    scope: first(raw.scope),
  };
  const data = await listTransfers(user, params);

  return (
    <div className="space-y-4">
      <PageHeader title={t("transfers")} description={t("transferHint")} />

      <Card className="overflow-hidden">
        <form action="/assets/transfers" className="flex flex-wrap items-end gap-2 border-b border-border bg-surface-muted/40 px-3 py-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input name="q" defaultValue={params.q} placeholder={t("searchPlaceholder")} className="h-8 pl-8 text-xs" />
          </div>
          <Select name="status" defaultValue={params.status ?? ""} className="h-8 w-auto text-xs">
            <option value="">{tc("all")} — {tc("status")}</option>
            {TRANSFER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0) + status.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
          <Button type="submit" size="sm" variant="secondary">
            <Filter className="size-3.5" /> {tc("apply")}
          </Button>
          <Button type="button" size="sm" variant="ghost" asChild>
            <Link href="/assets/transfers">{tc("reset")}</Link>
          </Button>
        </form>

        {data.items.length === 0 ? (
          <EmptyState icon={ArrowLeftRight} title={t("noTransfers")} description={tc("noResultsHint")} />
        ) : (
          <>
            <TableWrap>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("assetTag")}</TableHead>
                    <TableHead>{t("transfer")}</TableHead>
                    <TableHead>{t("transferReason")}</TableHead>
                    <TableHead>{tc("status")}</TableHead>
                    <TableHead>{tc("submittedAt")}</TableHead>
                    <TableHead className="text-right">{tc("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((transfer) => (
                    <TableRow key={transfer.id}>
                      <TableCell>
                        <Link href={`/assets/${transfer.asset.id}`} className="font-mono text-[11px] font-medium text-primary hover:underline">
                          {transfer.asset.assetTag}
                        </Link>
                        <p className="max-w-[180px] truncate text-[11px] text-muted">{transfer.asset.name}</p>
                      </TableCell>
                      <TableCell className="text-[11.5px]">
                        <p>{transfer.fromEmployee?.user.name ?? "—"} → {transfer.toEmployee?.user.name ?? "—"}</p>
                        <p className="text-[10px] text-muted">
                          {[transfer.fromWing?.name, transfer.toWing?.name].filter(Boolean).join(" → ") || ""}
                        </p>
                      </TableCell>
                      <TableCell className="max-w-[260px] text-[11.5px] text-muted">
                        <p className="line-clamp-2">{transfer.reason}</p>
                        <p className="text-[10px]">by {transfer.requestedBy.name}</p>
                      </TableCell>
                      <TableCell>
                        <TransferStatusBadge status={transfer.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[10.5px] text-muted">{formatDateTime(transfer.requestedAt, locale)}</TableCell>
                      <TableCell className="text-right">
                        {data.canApprove && transfer.status === "PENDING" ? (
                          <TransferDecisionActions transferId={transfer.id} />
                        ) : (
                          <span className="text-[10.5px] text-muted">{transfer.approvedBy?.name ?? "—"}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            <Pagination page={data.page} pageCount={data.pageCount} basePath="/assets/transfers" query={{ ...params }} />
          </>
        )}
      </Card>
      <p className="text-[11px] text-muted">{formatNumber(data.total, locale)} transfer request(s)</p>
    </div>
  );
}
