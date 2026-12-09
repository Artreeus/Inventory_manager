"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, Boxes, Building2, Search, TicketCheck, Users } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type SearchResult = {
  id: string;
  label: string;
  sublabel?: string;
  href: string;
};

type SearchPayload = {
  assets: SearchResult[];
  tickets: SearchResult[];
  employees: SearchResult[];
  organisation: SearchResult[];
};

const EMPTY: SearchPayload = { assets: [], tickets: [], employees: [], organisation: [] };

const GROUP_META = [
  { key: "assets", icon: Boxes },
  { key: "tickets", icon: TicketCheck },
  { key: "employees", icon: Users },
  { key: "organisation", icon: Building2 },
] as const;

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("pwa");
  const tc = useTranslations("common");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [payload, setPayload] = useState<SearchPayload>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setQuery("");
      setPayload(EMPTY);
      setFailed(false);
      setLoading(false);
    }
    onOpenChange(nextOpen);
  }

  function handleQueryChange(nextQuery: string) {
    setQuery(nextQuery);
    if (nextQuery.trim().length < 2) {
      setPayload(EMPTY);
      setLoading(false);
      setFailed(false);
    } else {
      setLoading(true);
    }
  }

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          headers: { accept: "application/json" },
        });
        if (!response.ok) throw new Error("Search failed");
        const body = (await response.json()) as { data: SearchPayload };
        if (active) {
          setPayload({
            assets: body.data?.assets ?? [],
            tickets: body.data?.tickets ?? [],
            employees: body.data?.employees ?? [],
            organisation: body.data?.organisation ?? [],
          });
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  const total = useMemo(
    () => payload.assets.length + payload.tickets.length + payload.employees.length + payload.organisation.length,
    [payload],
  );

  function go(href: string) {
    onOpenChange(false);
    router.push(href);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="top-[12%] max-w-xl translate-y-0 p-0" aria-describedby={undefined}>
        <DialogTitle className="sr-only">{t("openSearch")}</DialogTitle>
        <DialogDescription className="sr-only">{t("searchHint")}</DialogDescription>
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="size-4 shrink-0 text-muted" />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder={tc("searchPlaceholder")}
            className="h-12 w-full bg-transparent text-[13px] outline-none placeholder:text-muted/70"
            aria-label={tc("search")}
          />
          <kbd className="rounded border border-border bg-surface-muted px-1.5 py-0.5 text-[10px] text-muted">ESC</kbd>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto p-2">
          {query.trim().length < 2 ? (
            <p className="px-3 py-8 text-center text-xs text-muted">{t("searchEmpty")}</p>
          ) : loading ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-9 w-full" />
              ))}
            </div>
          ) : failed ? (
            <p className="px-3 py-8 text-center text-xs text-critical">{tc("error")}</p>
          ) : total === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-muted">{t("searchNoResults")}</p>
          ) : (
            <div className="space-y-3">
              {GROUP_META.map((group) => {
                const results = payload[group.key];
                if (results.length === 0) return null;
                const Icon = group.icon;
                return (
                  <section key={group.key}>
                    <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                      {t(`searchSections.${group.key}`)}
                    </p>
                    <ul>
                      {results.map((result) => (
                        <li key={`${group.key}-${result.id}`}>
                          <button
                            type="button"
                            onClick={() => go(result.href)}
                            className={cn(
                              "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left transition-colors hover:bg-surface-muted",
                            )}
                          >
                            <span className="flex size-7 shrink-0 items-center justify-center rounded border border-border bg-surface-muted text-muted">
                              <Icon className="size-3.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[12.5px] font-medium text-foreground">{result.label}</span>
                              {result.sublabel ? (
                                <span className="block truncate text-[11px] text-muted">{result.sublabel}</span>
                              ) : null}
                            </span>
                            <ArrowRight className="size-3.5 shrink-0 text-muted/60" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface-muted/60 px-4 py-2 text-[10px] text-muted">
          <span>{t("searchHint")}</span>
          <span className="hidden sm:inline">Ctrl K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
