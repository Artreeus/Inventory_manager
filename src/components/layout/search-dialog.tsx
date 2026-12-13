"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Boxes,
  Building2,
  Clock,
  CornerDownLeft,
  FileBarChart,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  PlusCircle,
  Search,
  Sparkles,
  TicketCheck,
  Users,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar } from "@/components/ui/avatar";
import { AssetImage } from "@/components/assets/asset-image";
import { AssetStatusBadge, TicketStatusBadge } from "@/components/domain/badges";
import { hasPermission, PERMISSIONS, type PermissionKey } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type SearchResult = {
  id: string;
  label: string;
  sublabel?: string;
  meta?: string;
  badge?: string;
  badgeKind?: "asset" | "ticket" | "org";
  imageUrl?: string | null;
  categoryCode?: string;
  href: string;
};

type SearchPayload = {
  assets: SearchResult[];
  tickets: SearchResult[];
  employees: SearchResult[];
  organisation: SearchResult[];
};

type GroupKey = "assets" | "tickets" | "employees" | "organisation";
type FilterTab = "all" | GroupKey;

const EMPTY: SearchPayload = { assets: [], tickets: [], employees: [], organisation: [] };
const RECENT_KEY = "ictams_recent_searches";
const MAX_RECENT = 5;

const GROUP_META = [
  { key: "assets", icon: Boxes, tone: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 dark:text-indigo-300" },
  { key: "tickets", icon: TicketCheck, tone: "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300" },
  { key: "employees", icon: Users, tone: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300" },
  { key: "organisation", icon: Building2, tone: "bg-violet-500/10 text-violet-700 border-violet-500/20 dark:text-violet-300" },
] as const;

type QuickAction = {
  id: string;
  labelKey: string;
  keywords: string;
  href: string;
  icon: typeof Boxes;
  tone: string;
  permissions?: PermissionKey[];
};

const QUICK_ACTIONS: QuickAction[] = [
  { id: "dashboard", labelKey: "dashboard", keywords: "home overview metrics kpi", href: "/dashboard", icon: LayoutDashboard, tone: "bg-primary/10 text-primary border-primary/20", permissions: [PERMISSIONS.DASHBOARD_VIEW] },
  { id: "assets", labelKey: "assets", keywords: "inventory hardware equipment laptop desktop", href: "/assets", icon: Boxes, tone: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20 dark:text-indigo-300", permissions: [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING, PERMISSIONS.ASSET_READ_OWN] },
  { id: "assets-cards", labelKey: "assetCards", keywords: "card view gallery images photos grid", href: "/assets?view=cards", icon: LayoutGrid, tone: "bg-sky-500/10 text-sky-600 border-sky-500/20 dark:text-sky-300", permissions: [PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING, PERMISSIONS.ASSET_READ_OWN] },
  { id: "assets-new", labelKey: "registerAsset", keywords: "add create register new asset hardware", href: "/assets/new", icon: PlusCircle, tone: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-300", permissions: [PERMISSIONS.ASSET_CREATE] },
  { id: "tickets", labelKey: "allTickets", keywords: "service desk requests helpdesk issues", href: "/tickets", icon: TicketCheck, tone: "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300", permissions: [PERMISSIONS.TICKET_READ_OWN, PERMISSIONS.TICKET_READ_ALL, PERMISSIONS.TICKET_READ_WING, PERMISSIONS.TICKET_READ_ASSIGNED] },
  { id: "tickets-new", labelKey: "newRequest", keywords: "create submit report ticket problem", href: "/tickets/new", icon: Sparkles, tone: "bg-rose-500/10 text-rose-600 border-rose-500/20 dark:text-rose-300", permissions: [PERMISSIONS.TICKET_CREATE] },
  { id: "employees", labelKey: "employees", keywords: "staff directory people users", href: "/employees", icon: Users, tone: "bg-teal-500/10 text-teal-600 border-teal-500/20 dark:text-teal-300", permissions: [PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_WING, PERMISSIONS.EMPLOYEE_READ_SELF] },
  { id: "reports", labelKey: "reports", keywords: "export csv analytics audit summary", href: "/reports", icon: FileBarChart, tone: "bg-violet-500/10 text-violet-600 border-violet-500/20 dark:text-violet-300", permissions: [PERMISSIONS.REPORT_EXPORT, PERMISSIONS.REPORT_ASSET, PERMISSIONS.REPORT_SERVICE, PERMISSIONS.REPORT_WING] },
];

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

function writeRecentSearches(items: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(items.slice(0, MAX_RECENT)));
  } catch {
    // Ignore storage quota / privacy errors.
  }
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (q.length < 2) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);
  return (
    <>
      {before}
      <mark className="rounded bg-primary/15 px-0.5 font-semibold text-primary dark:bg-primary/25 dark:text-primary">
        {match}
      </mark>
      {after}
    </>
  );
}

export function SearchDialog({
  open,
  onOpenChange,
  permissions = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  permissions?: readonly string[];
}) {
  const t = useTranslations("pwa");
  const tc = useTranslations("common");
  const tnav = useTranslations("nav");
  const tassets = useTranslations("assets");
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [payload, setPayload] = useState<SearchPayload>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recent, setRecent] = useState<string[]>(() => readRecentSearches());
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  function resolveActionLabel(labelKey: string): string {
    if (labelKey === "assetCards") return `${tassets("title")} · ${tassets("cardView")}`;
    if (labelKey === "registerAsset") return tassets("newAsset");
    return tnav(labelKey as "dashboard");
  }

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setRecent(readRecentSearches());
      setActiveIndex(-1);
    } else {
      setQuery("");
      setPayload(EMPTY);
      setFailed(false);
      setLoading(false);
      setActiveTab("all");
      setActiveIndex(-1);
    }
    onOpenChange(nextOpen);
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    setActiveIndex(-1);
    if (nextQuery.trim().length < 2) {
      setPayload(EMPTY);
      setLoading(false);
      setFailed(false);
      setActiveTab("all");
    } else {
      setLoading(true);
    }
  }

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          headers: { accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Search failed");
        const body = (await response.json()) as { data: SearchPayload };
        setPayload({
          assets: body.data?.assets ?? [],
          tickets: body.data?.tickets ?? [],
          employees: body.data?.employees ?? [],
          organisation: body.data?.organisation ?? [],
        });
        setFailed(false);
      } catch (err) {
        if ((err as { name?: string })?.name !== "AbortError") {
          setFailed(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const trimmed = query.trim();
  const isSearching = trimmed.length >= 2;

  const allowedQuickActions = useMemo(
    () => QUICK_ACTIONS.filter((action) => !action.permissions || hasPermission(permissions, action.permissions)),
    [permissions],
  );

  const matchedQuickActions = useMemo(() => {
    const q = trimmed.toLowerCase();
    if (!q) return allowedQuickActions;
    return allowedQuickActions.filter((action) => {
      const label = resolveActionLabel(action.labelKey).toLowerCase();
      return label.includes(q) || action.keywords.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmed, allowedQuickActions]);

  const counts = useMemo(
    () => ({
      all: payload.assets.length + payload.tickets.length + payload.employees.length + payload.organisation.length,
      assets: payload.assets.length,
      tickets: payload.tickets.length,
      employees: payload.employees.length,
      organisation: payload.organisation.length,
    }),
    [payload],
  );

  const visibleGroups = useMemo(() => {
    return GROUP_META.filter((group) => {
      if (activeTab !== "all" && activeTab !== group.key) return false;
      return payload[group.key].length > 0;
    });
  }, [activeTab, payload]);

  const flatItems = useMemo(() => {
    if (!isSearching) {
      return matchedQuickActions.map((action) => ({ key: `action-${action.id}`, href: action.href, saveTerm: false }));
    }
    const items: { key: string; href: string; saveTerm: boolean }[] = [];
    for (const group of visibleGroups) {
      for (const result of payload[group.key]) {
        items.push({ key: `${group.key}-${result.id}`, href: result.href, saveTerm: true });
      }
    }
    if (activeTab === "all") {
      for (const action of matchedQuickActions.slice(0, 3)) {
        items.push({ key: `action-${action.id}`, href: action.href, saveTerm: false });
      }
    }
    return items;
  }, [isSearching, matchedQuickActions, visibleGroups, payload, activeTab]);

  const safeActiveIndex =
    activeIndex >= 0 && flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : -1;
  const activeKey = safeActiveIndex >= 0 ? flatItems[safeActiveIndex]?.key : undefined;

  const availableTabs = useMemo<FilterTab[]>(() => {
    const tabs: FilterTab[] = ["all"];
    for (const group of GROUP_META) {
      if (payload[group.key].length > 0) tabs.push(group.key);
    }
    return tabs;
  }, [payload]);

  function rememberQuery(term: string) {
    const clean = term.trim();
    if (clean.length < 2) return;
    const next = [clean, ...recent.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
    setRecent(next);
    writeRecentSearches(next);
  }

  function clearRecent() {
    setRecent([]);
    writeRecentSearches([]);
  }

  function go(href: string, saveTerm = false) {
    if (saveTerm && trimmed.length >= 2) {
      rememberQuery(trimmed);
    }
    handleOpenChange(false);
    router.push(href);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatItems.length === 0) return;
      const next = safeActiveIndex < 0 ? 0 : (safeActiveIndex + 1) % flatItems.length;
      setActiveIndex(next);
      const target = listRef.current?.querySelector<HTMLElement>(`[data-item-key="${CSS.escape(flatItems[next].key)}"]`);
      target?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatItems.length === 0) return;
      const next = safeActiveIndex < 0 ? flatItems.length - 1 : (safeActiveIndex - 1 + flatItems.length) % flatItems.length;
      setActiveIndex(next);
      const target = listRef.current?.querySelector<HTMLElement>(`[data-item-key="${CSS.escape(flatItems[next].key)}"]`);
      target?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      const current = safeActiveIndex >= 0 ? flatItems[safeActiveIndex] : isSearching ? flatItems[0] : undefined;
      if (current) {
        event.preventDefault();
        go(current.href, current.saveTerm);
      }
    } else if (event.key === "Tab" && isSearching && availableTabs.length > 1) {
      event.preventDefault();
      const idx = availableTabs.indexOf(activeTab);
      const nextTab = availableTabs[(idx + 1) % availableTabs.length];
      setActiveTab(nextTab);
      setActiveIndex(-1);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        hideClose
        className="top-[10%] max-w-2xl translate-y-0 border-border-strong/70 p-0 shadow-[0_24px_70px_-15px_rgba(2,6,23,0.45)] ring-1 ring-black/5 dark:ring-white/10"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">{t("openSearch")}</DialogTitle>
        <DialogDescription className="sr-only">{t("searchHint")}</DialogDescription>

        {/* Search input header */}
        <div
          onMouseDown={() => setActiveIndex(-1)}
          className="flex items-center gap-2.5 border-b border-border bg-surface px-4 py-1"
        >
          {loading ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
          ) : (
            <Search className="size-4 shrink-0 text-primary/80" />
          )}
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            onFocus={() => setActiveIndex(-1)}
            onKeyDown={handleKeyDown}
            placeholder={tc("searchPlaceholder")}
            className="h-12 w-full bg-transparent text-[13.5px] font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted/75"
            aria-label={tc("search")}
          />
          <div className="flex shrink-0 items-center gap-1.5">
            {query ? (
              <button
                type="button"
                onClick={() => {
                  handleQueryChange("");
                  inputRef.current?.focus();
                }}
                aria-label={tc("clear")}
                className="inline-flex size-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="rounded-md border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted transition-colors hover:border-border-strong hover:text-foreground"
              aria-label={t("closeSearch")}
            >
              ESC
            </button>
          </div>
        </div>

        {/* Category filter bar when results exist */}
        {isSearching && !loading && counts.all > 0 ? (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border/80 bg-surface-muted/40 px-3 py-2 no-scrollbar">
            {availableTabs.map((tab) => {
              const selected = activeTab === tab;
              const label = tab === "all" ? tc("all") : t(`searchSections.${tab}`);
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab);
                    setActiveIndex(-1);
                    inputRef.current?.focus();
                  }}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                    selected
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "border border-border bg-surface text-muted hover:bg-surface-muted hover:text-foreground",
                  )}
                >
                  <span>{label}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0 text-[10px] tabular",
                      selected ? "bg-white/20 text-white" : "bg-surface-muted text-muted",
                    )}
                  >
                    {counts[tab]}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Results body */}
        <div
          ref={listRef}
          onMouseLeave={() => setActiveIndex(-1)}
          className="max-h-[58dvh] overflow-y-auto p-2.5"
        >
          {!isSearching ? (
            <div className="space-y-4">
              {recent.length > 0 ? (
                <section>
                  <div className="flex items-center justify-between px-2 pb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      <Clock className="size-3" /> {t("recentSearches")}
                    </span>
                    <button
                      type="button"
                      onClick={clearRecent}
                      className="text-[10.5px] font-medium text-muted transition-colors hover:text-foreground"
                    >
                      {tc("clear")}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-2">
                    {recent.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          handleQueryChange(term);
                          inputRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted/60 px-2.5 py-1 text-[11.5px] text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                      >
                        <Search className="size-3 text-muted" />
                        <span>{term}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              <section>
                <p className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                  {t("quickActions")}
                </p>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {matchedQuickActions.map((action) => {
                    const Icon = action.icon;
                    const itemKey = `action-${action.id}`;
                    const isActive = activeKey === itemKey;
                    const idx = flatItems.findIndex((item) => item.key === itemKey);
                    return (
                      <li key={action.id}>
                        <button
                          type="button"
                          data-item-key={itemKey}
                          onMouseEnter={() => {
                            if (idx >= 0) setActiveIndex(idx);
                          }}
                          onClick={() => go(action.href)}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                            isActive
                              ? "bg-primary/10 text-foreground ring-1 ring-primary/25"
                              : "hover:bg-surface-muted",
                          )}
                        >
                          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md border", action.tone)}>
                            <Icon className="size-3.5" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">
                            {resolveActionLabel(action.labelKey)}
                          </span>
                          {isActive ? (
                            <CornerDownLeft className="size-3.5 shrink-0 text-primary" />
                          ) : (
                            <ArrowRight className="size-3.5 shrink-0 text-muted/40" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>
          ) : loading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3 rounded-lg border border-border/60 p-2.5">
                  <Skeleton className="size-8 shrink-0 rounded-md" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/5" />
                    <Skeleton className="h-2.5 w-3/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : failed ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs font-medium text-critical">{tc("error")}</p>
            </div>
          ) : counts.all === 0 && matchedQuickActions.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <span className="mb-2.5 flex size-10 items-center justify-center rounded-full border border-border bg-surface-muted text-muted">
                <Search className="size-4" />
              </span>
              <p className="text-[13px] font-medium text-foreground">{t("searchNoResults")}</p>
              <p className="mt-1 text-[11.5px] text-muted">{tc("noResultsHint")}</p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {visibleGroups.map((group) => {
                const results = payload[group.key];
                const Icon = group.icon;
                return (
                  <section key={group.key}>
                    <div className="flex items-center justify-between px-2 pb-1.5">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                        {t(`searchSections.${group.key}`)}
                      </span>
                      <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium tabular text-muted">
                        {results.length}
                      </span>
                    </div>
                    <ul className="space-y-0.5">
                      {results.map((result) => {
                        const itemKey = `${group.key}-${result.id}`;
                        const isActive = activeKey === itemKey;
                        const idx = flatItems.findIndex((item) => item.key === itemKey);
                        return (
                          <li key={itemKey}>
                            <button
                              type="button"
                              data-item-key={itemKey}
                              onMouseEnter={() => {
                                if (idx >= 0) setActiveIndex(idx);
                              }}
                              onClick={() => go(result.href, true)}
                              className={cn(
                                "group flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors",
                                isActive
                                  ? "bg-primary/10 ring-1 ring-primary/25"
                                  : "hover:bg-surface-muted/80",
                              )}
                            >
                              {group.key === "assets" ? (
                                <AssetImage
                                  src={result.imageUrl}
                                  alt={result.label}
                                  categoryCode={result.categoryCode}
                                  variant="thumb"
                                  className="size-9 shrink-0 rounded-md border border-border"
                                />
                              ) : group.key === "employees" ? (
                                <Avatar name={result.label} size="sm" className="size-8 shrink-0" />
                              ) : (
                                <span
                                  className={cn(
                                    "flex size-8 shrink-0 items-center justify-center rounded-md border",
                                    group.tone,
                                  )}
                                >
                                  <Icon className="size-4" />
                                </span>
                              )}

                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-2">
                                  <span className="truncate text-[13px] font-medium text-foreground">
                                    <HighlightMatch text={result.label} query={trimmed} />
                                  </span>
                                  {result.meta ? (
                                    <span className="shrink-0 rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted">
                                      <HighlightMatch text={result.meta} query={trimmed} />
                                    </span>
                                  ) : null}
                                </span>
                                {result.sublabel ? (
                                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                                    <HighlightMatch text={result.sublabel} query={trimmed} />
                                  </span>
                                ) : null}
                              </span>

                              <span className="flex shrink-0 items-center gap-2">
                                {result.badge && result.badgeKind === "asset" ? (
                                  <AssetStatusBadge status={result.badge} className="hidden sm:inline-flex" />
                                ) : result.badge && result.badgeKind === "ticket" ? (
                                  <TicketStatusBadge status={result.badge} className="hidden sm:inline-flex" />
                                ) : result.badge && result.badgeKind === "org" ? (
                                  <span className="hidden rounded border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted sm:inline-flex">
                                    {result.badge}
                                  </span>
                                ) : null}
                                {isActive ? (
                                  <CornerDownLeft className="size-3.5 text-primary" />
                                ) : (
                                  <ArrowRight className="size-3.5 text-muted/45 transition-transform group-hover:translate-x-0.5" />
                                )}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}

              {activeTab === "all" && matchedQuickActions.length > 0 ? (
                <section>
                  <div className="flex items-center justify-between px-2 pb-1.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                      {t("quickActions")}
                    </span>
                  </div>
                  <ul className="space-y-0.5">
                    {matchedQuickActions.slice(0, 3).map((action) => {
                      const Icon = action.icon;
                      const itemKey = `action-${action.id}`;
                      const isActive = activeKey === itemKey;
                      const idx = flatItems.findIndex((item) => item.key === itemKey);
                      return (
                        <li key={action.id}>
                          <button
                            type="button"
                            data-item-key={itemKey}
                            onMouseEnter={() => {
                              if (idx >= 0) setActiveIndex(idx);
                            }}
                            onClick={() => go(action.href)}
                            className={cn(
                              "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors",
                              isActive ? "bg-primary/10 ring-1 ring-primary/25" : "hover:bg-surface-muted/80",
                            )}
                          >
                            <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md border", action.tone)}>
                              <Icon className="size-3.5" />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">
                              <HighlightMatch text={resolveActionLabel(action.labelKey)} query={trimmed} />
                            </span>
                            {isActive ? (
                              <CornerDownLeft className="size-3.5 shrink-0 text-primary" />
                            ) : (
                              <ArrowRight className="size-3.5 shrink-0 text-muted/45" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}
            </div>
          )}
        </div>

        {/* Keyboard shortcuts footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface-muted/50 px-4 py-2 text-[10.5px] text-muted">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[9.5px] text-foreground/80">↑↓</kbd>
              {t("searchNavigate")}
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[9.5px] text-foreground/80">↵</kbd>
              {t("searchOpen")}
            </span>
            {isSearching && availableTabs.length > 1 ? (
              <span className="hidden items-center gap-1 sm:inline-flex">
                <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[9.5px] text-foreground/80">Tab</kbd>
                {t("searchFilter")}
              </span>
            ) : null}
          </div>
          <span className="inline-flex items-center gap-1.5">
            {isSearching && !loading ? (
              <span className="tabular font-medium text-foreground/80">
                {t("searchResultsCount", { count: counts.all })}
              </span>
            ) : (
              <span className="hidden sm:inline">{t("searchScopeNote")}</span>
            )}
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
