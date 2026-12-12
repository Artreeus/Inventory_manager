import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  Boxes,
  Building2,
  Filter,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  Tag,
  UserRound,
} from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { listAssetManufacturers, listAssets, listAssetSuppliers } from "@/server/services/assets";
import { formatCurrency, formatNumber, formatRelativeTime } from "@/lib/format";
import { ASSET_CONDITIONS, ASSET_STATUSES } from "@/lib/constants";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { AssetConditionBadge, AssetStatusBadge } from "@/components/domain/badges";
import { AssetImage } from "@/components/assets/asset-image";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Assets" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AssetsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission(
    [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING, PERMISSIONS.ASSET_READ_OWN],
    "/assets",
  );
  const t = await getTranslations("assets");
  const tc = await getTranslations("common");
  const ts = await getTranslations("status.asset");
  const tcond = await getTranslations("status.condition");
  const locale = await getLocale();
  const raw = await searchParams;

  const view: "table" | "cards" = first(raw.view) === "cards" ? "cards" : "table";

  const params = {
    q: first(raw.q),
    status: first(raw.status),
    condition: first(raw.condition),
    categoryId: first(raw.categoryId),
    manufacturer: first(raw.manufacturer),
    supplier: first(raw.supplier),
    wingId: first(raw.wingId),
    departmentId: first(raw.departmentId),
    employeeId: first(raw.employeeId),
    warrantyExpiring: first(raw.warrantyExpiring),
    scope: first(raw.scope),
    page: first(raw.page),
    pageSize: first(raw.pageSize),
    sort: first(raw.sort),
    dir: first(raw.dir),
    view: view === "cards" ? "cards" : undefined,
  };

  const canManageOrg = hasPermission(user.permissions, PERMISSIONS.ORG_READ);
  const [data, categories, wings, manufacturers, suppliers] = await Promise.all([
    listAssets(user, params),
    prisma.assetCategory.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    canManageOrg
      ? prisma.wing.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } })
      : Promise.resolve([]),
    listAssetManufacturers(user),
    listAssetSuppliers(user),
  ]);

  const statusCounts = data.statusCounts;
  const totalAll = Object.values(statusCounts).reduce((sum, value) => sum + value, 0);

  function buildHref(overrides: Record<string, string | undefined>) {
    const search = new URLSearchParams();
    const merged: Record<string, string | undefined> = { ...params, ...overrides };
    for (const [key, value] of Object.entries(merged)) {
      if (value) search.set(key, value);
    }
    return `/assets${search.toString() ? `?${search.toString()}` : ""}`;
  }

  function statusHref(status: string) {
    return buildHref({ status: status || undefined, page: undefined });
  }

  const manufacturerOptions =
    params.manufacturer && !manufacturers.some((m) => m.toLowerCase() === params.manufacturer?.toLowerCase())
      ? [params.manufacturer, ...manufacturers]
      : manufacturers;

  const supplierOptions =
    params.supplier && !suppliers.some((s) => s.toLowerCase() === params.supplier?.toLowerCase())
      ? [params.supplier, ...suppliers]
      : suppliers;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Inventory layout"
              className="inline-flex items-center rounded-md border border-border bg-surface p-0.5 shadow-xs"
            >
              <Link
                href={buildHref({ view: undefined })}
                aria-current={view === "table" ? "true" : undefined}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[11.5px] font-medium transition-colors",
                  view === "table"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-foreground",
                )}
              >
                <List className="size-3.5" />
                <span className="hidden sm:inline">{t("tableView")}</span>
              </Link>
              <Link
                href={buildHref({ view: "cards" })}
                aria-current={view === "cards" ? "true" : undefined}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-[11.5px] font-medium transition-colors",
                  view === "cards"
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted hover:text-foreground",
                )}
              >
                <LayoutGrid className="size-3.5" />
                <span className="hidden sm:inline">{t("cardView")}</span>
              </Link>
            </div>
            {hasPermission(user.permissions, PERMISSIONS.ASSET_CREATE) ? (
              <Button variant="primary" asChild>
                <Link href="/assets/new">
                  <Plus className="size-4" /> {t("newAsset")}
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatusTile label={tc("all")} value={totalAll} href={statusHref("")} active={!params.status} />
        {ASSET_STATUSES.map((status) => (
          <StatusTile
            key={status}
            label={ts(status)}
            value={statusCounts[status] ?? 0}
            href={statusHref(status)}
            active={params.status === status}
          />
        ))}
      </div>

      <Card className="overflow-hidden">
        <form action="/assets" className="flex flex-wrap items-end gap-2 border-b border-border bg-surface-muted/40 px-3 py-2.5">
          {params.scope ? <input type="hidden" name="scope" value={params.scope} /> : null}
          {view === "cards" ? <input type="hidden" name="view" value="cards" /> : null}
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input name="q" defaultValue={params.q} placeholder={t("searchPlaceholder")} className="h-8 pl-8 text-xs" />
          </div>
          <Select name="status" defaultValue={params.status ?? ""} className="h-8 w-auto text-xs" aria-label={tc("status")}>
            <option value="">{tc("all")} — {tc("status")}</option>
            {ASSET_STATUSES.map((status) => (
              <option key={status} value={status}>
                {ts(status)}
              </option>
            ))}
          </Select>
          <Select name="condition" defaultValue={params.condition ?? ""} className="h-8 w-auto text-xs" aria-label={t("condition")}>
            <option value="">{tc("all")} — {t("condition")}</option>
            {ASSET_CONDITIONS.map((condition) => (
              <option key={condition} value={condition}>
                {tcond(condition)}
              </option>
            ))}
          </Select>
          <Select name="categoryId" defaultValue={params.categoryId ?? ""} className="h-8 w-auto min-w-[140px] text-xs" aria-label={t("category")}>
            <option value="">{tc("all")} — {t("category")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          {manufacturerOptions.length ? (
            <Select name="manufacturer" defaultValue={params.manufacturer ?? ""} className="h-8 w-auto min-w-[145px] text-xs" aria-label={t("manufacturer")}>
              <option value="">{tc("all")} — {t("manufacturer")}</option>
              {manufacturerOptions.map((company) => (
                <option key={company} value={company}>
                  {company}
                </option>
              ))}
            </Select>
          ) : null}
          {supplierOptions.length ? (
            <Select name="supplier" defaultValue={params.supplier ?? ""} className="h-8 w-auto min-w-[145px] text-xs" aria-label={t("supplier")}>
              <option value="">{tc("all")} — {t("supplier")}</option>
              {supplierOptions.map((vendor) => (
                <option key={vendor} value={vendor}>
                  {vendor}
                </option>
              ))}
            </Select>
          ) : null}
          {wings.length ? (
            <Select name="wingId" defaultValue={params.wingId ?? ""} className="h-8 w-auto min-w-[130px] text-xs" aria-label={t("wing")}>
              <option value="">{tc("all")} — {t("wing")}</option>
              {wings.map((wing) => (
                <option key={wing.id} value={wing.id}>
                  {wing.name}
                </option>
              ))}
            </Select>
          ) : null}
          <label className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2 text-[11px] text-muted">
            <input type="checkbox" name="warrantyExpiring" value="true" defaultChecked={params.warrantyExpiring === "true"} className="size-3.5 accent-primary" />
            {t("filterWarranty")}
          </label>
          <Button type="submit" size="sm" variant="secondary">
            <Filter className="size-3.5" /> {tc("apply")}
          </Button>
          <Button type="button" size="sm" variant="ghost" asChild>
            <Link href={view === "cards" ? "/assets?view=cards" : "/assets"}>{tc("reset")}</Link>
          </Button>
        </form>

        {data.items.length === 0 ? (
          <EmptyState icon={Boxes} title={tc("noResults")} description={tc("noResultsHint")} />
        ) : (
          <>
            {view === "cards" ? (
              <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {data.items.map((asset) => {
                  const brandLine = [
                    asset.brand,
                    asset.model,
                    asset.manufacturer && asset.manufacturer.toLowerCase() !== asset.brand?.toLowerCase()
                      ? asset.manufacturer
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  const locationLabel = asset.room?.number
                    ? `Room ${asset.room.number}${asset.wing?.name ? ` · ${asset.wing.name}` : ""}`
                    : asset.wing?.name ?? "—";

                  return (
                    <article
                      key={asset.id}
                      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                    >
                      <Link href={`/assets/${asset.id}`} className="relative block aspect-[16/10] w-full overflow-hidden border-b border-border/80">
                        <AssetImage
                          src={asset.imageUrl}
                          alt={asset.name}
                          categoryCode={asset.category.code}
                          categoryName={asset.category.name}
                          manufacturer={asset.manufacturer ?? asset.brand}
                          variant="card"
                          className="h-full w-full"
                        />
                        <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-2">
                          <AssetStatusBadge status={asset.status} className="shadow-xs backdrop-blur-xs" />
                          <AssetConditionBadge condition={asset.condition} className="shadow-xs backdrop-blur-xs" />
                        </div>
                        <div className="pointer-events-none absolute bottom-2 left-2.5">
                          <span className="inline-flex items-center rounded-md border border-border/70 bg-surface/85 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs backdrop-blur-xs">
                            {asset.assetTag}
                          </span>
                        </div>
                      </Link>

                      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
                        <div className="min-w-0">
                          <Link
                            href={`/assets/${asset.id}`}
                            className="block truncate text-[13.5px] font-semibold text-foreground transition-colors group-hover:text-primary"
                            title={asset.name}
                          >
                            {asset.name}
                          </Link>
                          <p className="mt-0.5 truncate text-[11px] text-muted" title={brandLine || undefined}>
                            {brandLine || "—"}
                          </p>
                        </div>

                        <div className="space-y-1.5 text-[11.5px]">
                          <div className="flex items-center gap-1.5 text-muted">
                            <Tag className="size-3.5 shrink-0 opacity-75" />
                            <span className="truncate">{asset.category.name}</span>
                          </div>
                          {asset.manufacturer ? (
                            <div className="flex items-center gap-1.5 text-muted">
                              <Building2 className="size-3.5 shrink-0 opacity-75" />
                              <span className="truncate">{asset.manufacturer}</span>
                            </div>
                          ) : null}
                          <div className="flex items-center gap-1.5 text-muted">
                            <MapPin className="size-3.5 shrink-0 opacity-75" />
                            <span className="truncate">{locationLabel}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-muted">
                            <UserRound className="size-3.5 shrink-0 opacity-75" />
                            {asset.currentAssignee ? (
                              <Link
                                href={`/employees/${asset.currentAssignee.id}`}
                                className="truncate font-medium text-foreground hover:text-primary"
                              >
                                {asset.currentAssignee.user.name}
                              </Link>
                            ) : (
                              <span className="truncate">{t("noAssignment")}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-surface-muted/30 px-3.5 py-2 text-[11px]">
                        <span className="font-semibold tabular text-foreground">
                          {asset.purchasePrice ? formatCurrency(Number(asset.purchasePrice), locale) : "—"}
                        </span>
                        <span className="text-[10.5px] text-muted">
                          {formatRelativeTime(asset.updatedAt, locale)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <TableWrap>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("assetTag")}</TableHead>
                      <TableHead>{t("name")}</TableHead>
                      <TableHead>{t("category")}</TableHead>
                      <TableHead>{t("manufacturer")}</TableHead>
                      <TableHead>{tc("status")}</TableHead>
                      <TableHead>{t("condition")}</TableHead>
                      <TableHead>{t("assignedEmployee")}</TableHead>
                      <TableHead>{t("location")}</TableHead>
                      <TableHead className="text-right">{t("purchasePrice")}</TableHead>
                      <TableHead className="text-right">{tc("updatedAt")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((asset) => (
                      <TableRow key={asset.id}>
                        <TableCell>
                          <Link href={`/assets/${asset.id}`} className="font-mono text-[11px] font-medium text-primary hover:underline">
                            {asset.assetTag}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-[260px]">
                          <div className="flex items-center gap-2.5">
                            <Link href={`/assets/${asset.id}`} className="shrink-0">
                              <AssetImage
                                src={asset.imageUrl}
                                alt={asset.name}
                                categoryCode={asset.category.code}
                                variant="thumb"
                                className="size-9 rounded-md border border-border"
                              />
                            </Link>
                            <div className="min-w-0">
                              <Link href={`/assets/${asset.id}`} className="block truncate text-[12.5px] font-medium text-foreground hover:text-primary">
                                {asset.name}
                              </Link>
                              <p className="truncate text-[10.5px] text-muted">
                                {[asset.brand, asset.model].filter(Boolean).join(" · ") || "—"}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-[11.5px] text-muted">{asset.category.name}</TableCell>
                        <TableCell className="whitespace-nowrap text-[11.5px] text-muted">{asset.manufacturer ?? "—"}</TableCell>
                        <TableCell>
                          <AssetStatusBadge status={asset.status} />
                        </TableCell>
                        <TableCell>
                          <AssetConditionBadge condition={asset.condition} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-[11.5px]">
                          {asset.currentAssignee ? (
                            <Link href={`/employees/${asset.currentAssignee.id}`} className="hover:text-primary">
                              {asset.currentAssignee.user.name}
                            </Link>
                          ) : (
                            <span className="text-muted">{t("noAssignment")}</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-[10.5px] text-muted">
                          {asset.room?.number ? `Room ${asset.room.number}` : asset.wing?.name ?? "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right text-[11px] tabular">
                          {asset.purchasePrice ? formatCurrency(Number(asset.purchasePrice), locale) : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right text-[10.5px] text-muted">
                          {formatRelativeTime(asset.updatedAt, locale)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableWrap>
            )}
            <Pagination page={data.page} pageCount={data.pageCount} basePath="/assets" query={{ ...params }} />
          </>
        )}
      </Card>

      <p className="text-[11px] text-muted">
        {tc("showing", {
          from: formatNumber((data.page - 1) * data.pageSize + 1, locale),
          to: formatNumber(Math.min(data.page * data.pageSize, data.total), locale),
          total: formatNumber(data.total, locale),
        })}
      </p>
    </div>
  );
}

function StatusTile({
  label,
  value,
  href,
  active,
}: {
  label: string;
  value: number;
  href: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`rounded-lg border px-3 py-2.5 transition-colors ${
        active ? "border-primary/40 bg-primary/5" : "border-border bg-surface hover:bg-surface-muted"
      }`}
    >
      <p className="text-[10.5px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-[18px] font-semibold tabular text-foreground">{value}</p>
    </Link>
  );
}
