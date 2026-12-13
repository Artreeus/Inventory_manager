"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings2,
  UserRound,
  X,
} from "lucide-react";
import type { RoleKey } from "@prisma/client";
import { NAV_SECTIONS } from "./nav-config";
import { Brand } from "./brand";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { PageTransition } from "@/components/ui/motion";
import { RouteLoader3D } from "@/components/ui/route-loader-3d";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SearchDialog } from "./search-dialog";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type ShellUser = {
  id: string;
  name: string;
  email: string;
  roles: RoleKey[];
  permissions: string[];
  employee: { employeeCode: string; jobTitle: string | null; wing: { name: string } } | null;
};

const SIDEBAR_STORAGE_KEY = "ictams_sidebar_collapsed";
const sidebarListeners = new Set<() => void>();

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SIDEBAR_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSidebarCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function setSidebarCollapsedStorage(next: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
  } catch {
    // Ignore storage access errors.
  }
  sidebarListeners.forEach((listener) => listener());
}

const ALL_NAV_HREFS = NAV_SECTIONS.flatMap((section) => section.items.map((item) => item.href));

function useIsActive() {
  const pathname = usePathname();
  return (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    const matches = pathname === href || pathname.startsWith(href + "/");
    if (!matches) return false;
    return !ALL_NAV_HREFS.some(
      (other) =>
        other !== href &&
        other.length > href.length &&
        (pathname === other || pathname.startsWith(other + "/")),
    );
  };
}

export function AppShell({
  user,
  unreadCount,
  children,
}: {
  user: ShellUser;
  unreadCount: number;
  children: React.ReactNode;
}) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const tp = useTranslations("pwa");
  const tr = useTranslations("roles");
  const pathname = usePathname();
  const isActive = useIsActive();
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapsed = useSyncExternalStore(subscribeSidebar, getSidebarCollapsedSnapshot, () => false);
  const [navTarget, setNavTarget] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navigating = navTarget !== null && navTarget !== pathname;

  useEffect(() => {
    if (!navigating) return;
    const timer = window.setTimeout(() => setNavTarget(null), 6000);
    return () => window.clearTimeout(timer);
  }, [navigating]);

  function toggleCollapsed() {
    setSidebarCollapsedStorage(!collapsed);
  }

  function handleNavClick(href: string) {
    setMobileOpen(false);
    if (href !== pathname) {
      setNavTarget(href);
    }
  }

  const breadcrumbs = useMemo(() => {
    const parts = pathname.split("/").filter(Boolean);
    const labelMap: Record<string, string> = {
      dashboard: t("dashboard"),
      workspace: t("workspace"),
      tickets: t("tickets"),
      new: t("newRequest"),
      assets: t("assets"),
      categories: t("categories"),
      transfers: t("transfers"),
      maintenance: t("maintenance"),
      edit: tc("edit"),
      organisation: t("organisation"),
      wings: t("wings"),
      departments: t("departments"),
      rooms: t("rooms"),
      employees: t("employees"),
      reports: t("reports"),
      "audit-logs": t("auditLogs"),
      users: t("users"),
      roles: t("roles"),
      settings: t("settings"),
      notifications: t("notifications"),
      profile: t("profile"),
      forbidden: tc("error"),
    };

    return parts.map((segment, index) => {
      const href = "/" + parts.slice(0, index + 1).join("/");
      const prev = parts[index - 1];
      let label: string;
      if (prev === "reports" && segment === "assets") label = t("assetReports");
      else if (prev === "reports" && segment === "service") label = t("serviceReports");
      else label = labelMap[segment] ?? tc("details");

      return {
        href,
        label,
        isLast: index === parts.length - 1,
        linkable: segment !== "organisation",
      };
    });
  }, [pathname, t, tc]);

  const canCreateTicket = hasPermission(user.permissions, PERMISSIONS.TICKET_CREATE);
  const canManageSettings = hasPermission(user.permissions, PERMISSIONS.SETTINGS_MANAGE);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // Proceed to login even if request fails so client state clears.
    } finally {
      // Full navigation wipes in-memory Next.js client router cache across sessions.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    }
  }

  const sections = useMemo(
    () =>
      NAV_SECTIONS.map((section) => ({
        ...section,
        items: section.items.filter(
          (item) => !item.permissions || hasPermission(user.permissions, item.permissions),
        ),
      })).filter((section) => section.items.length > 0),
    [user.permissions],
  );

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const renderNav = (scope: "desktop" | "mobile") => {
    const isCollapsed = scope === "desktop" && collapsed;
    return (
      <div className="flex h-full flex-col">
        <div className={cn("flex h-14 items-center border-b border-border dark:border-white/10", isCollapsed ? "justify-center px-2" : "justify-between px-4")}>
          {isCollapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex size-8 items-center justify-center rounded-md border border-border bg-surface-muted text-foreground/80 transition-colors hover:bg-accent hover:text-primary dark:border-transparent dark:bg-white/10 dark:text-white/80 dark:hover:bg-white/15 dark:hover:text-white"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          ) : (
            <>
              <Brand href="/dashboard" subtitle={user.employee?.wing.name ?? "ICT Division"} />
              <div className="flex items-center gap-1">
                {scope === "desktop" ? (
                  <button
                    type="button"
                    onClick={toggleCollapsed}
                    title="Collapse sidebar"
                    aria-label="Collapse sidebar"
                    className="hidden rounded p-1.5 text-muted transition-colors hover:bg-surface-muted hover:text-foreground dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white lg:inline-flex"
                  >
                    <PanelLeftClose className="size-4" />
                  </button>
                ) : null}
                <button
                  type="button"
                  className="rounded p-1.5 text-muted hover:bg-surface-muted hover:text-foreground dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white lg:hidden"
                  onClick={() => setMobileOpen(false)}
                  aria-label={tc("close")}
                >
                  <X className="size-4" />
                </button>
              </div>
            </>
          )}
        </div>

        {canCreateTicket ? (
          <div className={cn("pb-2 pt-3", isCollapsed ? "px-2" : "px-3")}>
            <Link
              href="/tickets/new"
              title={isCollapsed ? t("newRequest") : undefined}
              onClick={() => handleNavClick("/tickets/new")}
              className={cn(
                "flex h-8 w-full items-center rounded-md border border-primary/20 bg-primary/10 text-[12px] font-medium text-primary transition-colors hover:bg-primary/15 dark:border-transparent dark:bg-white/10 dark:text-white/90 dark:hover:bg-white/15",
                isCollapsed ? "justify-center px-0" : "gap-2 px-2.5",
              )}
            >
              <Plus className="size-3.5 shrink-0" />
              {!isCollapsed ? <span>{t("newRequest")}</span> : null}
            </Link>
          </div>
        ) : null}

        <nav className={cn("no-scrollbar flex-1 overflow-y-auto pb-4", isCollapsed ? "px-2" : "px-2.5")} aria-label={tc("appShort")}>
          {sections.map((section, sectionIdx) => (
            <div key={section.key} className="mb-3">
              {isCollapsed ? (
                sectionIdx > 0 ? <div className="mx-2 my-2 h-px bg-border dark:bg-white/10" aria-hidden="true" /> : null
              ) : (
                <p className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/75 dark:text-white/35">
                  {t(section.key)}
                </p>
              )}
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href, item.exact);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={isCollapsed ? t(item.key) : undefined}
                        onClick={() => handleNavClick(item.href)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex h-8 items-center rounded-md text-[12.5px] transition-colors",
                          isCollapsed ? "justify-center px-0" : "gap-2.5 px-2",
                          active
                            ? "bg-accent font-medium text-primary dark:bg-white/[0.09] dark:text-white"
                            : "text-muted hover:bg-surface-muted hover:text-foreground dark:text-white/60 dark:hover:bg-white/5 dark:hover:text-white/90",
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId={`sidebar-active-indicator-${scope}`}
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary dark:bg-[#7b93ff]"
                            aria-hidden="true"
                          />
                        ) : null}
                        <Icon
                          className={cn(
                            "size-4 shrink-0 transition-colors",
                            active
                              ? "text-primary dark:text-[#9db0ff]"
                              : "text-muted/75 group-hover:text-foreground dark:text-white/35 dark:group-hover:text-white/75",
                          )}
                        />
                        {!isCollapsed ? <span className="truncate">{t(item.key)}</span> : null}
                        {item.key === "notifications" && unreadCount > 0 ? (
                          isCollapsed ? (
                            <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary dark:bg-[#7b93ff]" />
                          ) : (
                            <span className="ml-auto inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-semibold text-white dark:bg-[#7b93ff] dark:text-[#0c1220]">
                              {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                          )
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={cn("border-t border-border dark:border-white/10", isCollapsed ? "p-2" : "p-3")}>
          <div className={cn("flex items-center rounded-md py-1", isCollapsed ? "justify-center px-0" : "gap-2.5 px-1")}>
            <Avatar name={user.name} size="sm" className="bg-primary/10 text-primary dark:bg-white/10 dark:text-white" />
            {!isCollapsed ? (
              <>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-medium text-foreground dark:text-white/90">{user.name}</p>
                  <p className="truncate text-[10px] text-muted dark:text-white/40">
                    {user.roles[0] ? tr(user.roles[0]) : user.email}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="rounded p-1 text-muted hover:bg-surface-muted hover:text-foreground dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-white"
                      aria-label={tc("profile")}
                    >
                      <ChevronDown className="size-3.5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent side="top" align="end" className="w-52">
                    <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link href="/profile" onClick={() => handleNavClick("/profile")}>
                        <UserRound /> {tc("profile")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/notifications" onClick={() => handleNavClick("/notifications")}>
                        <Bell /> {tc("notifications")}
                      </Link>
                    </DropdownMenuItem>
                    {canManageSettings ? (
                      <DropdownMenuItem asChild>
                        <Link href="/settings" onClick={() => handleNavClick("/settings")}>
                          <Settings2 /> {tc("settings")}
                        </Link>
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem asChild>
                      <Link href="/docs" target="_blank">
                        <BookOpen /> {t("documentation")}
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      destructive
                      disabled={loggingOut}
                      onSelect={(event) => {
                        event.preventDefault();
                        void handleLogout();
                      }}
                    >
                      <LogOut /> {loggingOut ? tc("loading") : tc("logout")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : null}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-[13px] focus:text-foreground focus:shadow-lg"
      >
        {tp("skipToContent")}
      </a>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden border-r border-border bg-sidebar transition-[width] duration-200 ease-out dark:border-white/10 lg:block",
          collapsed ? "w-[68px]" : "w-60",
        )}
      >
        {renderNav("desktop")}
      </aside>

      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 bg-[#0b1220]/60 backdrop-blur-[1px]"
              aria-label={tc("close")}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-y-0 left-0 w-64 border-r border-border bg-sidebar shadow-2xl dark:border-white/10"
            >
              {renderNav("mobile")}
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      <div className={cn("flex min-h-dvh flex-col transition-[padding] duration-200 ease-out", collapsed ? "lg:pl-[68px]" : "lg:pl-60")}>
        <header className="app-header sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
          <div className="flex h-14 items-center gap-2.5 px-3 py-2 sm:px-5">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label={tp("toggleSidebar")}
            >
              <Menu className="size-4" />
            </Button>

            {breadcrumbs.length > 0 ? (
              <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-[12px] md:flex">
                {breadcrumbs.map((crumb, idx) => (
                  <span key={crumb.href} className="inline-flex min-w-0 items-center gap-1">
                    {idx > 0 ? <ChevronRight className="size-3.5 shrink-0 text-muted/60" /> : null}
                    {crumb.isLast || !crumb.linkable ? (
                      <span className={cn("truncate", crumb.isLast ? "font-medium text-foreground" : "text-muted")}>
                        {crumb.label}
                      </span>
                    ) : (
                      <Link href={crumb.href} className="truncate text-muted transition-colors hover:text-foreground">
                        {crumb.label}
                      </Link>
                    )}
                  </span>
                ))}
                <span className="mx-2 h-4 w-px shrink-0 bg-border" aria-hidden="true" />
              </nav>
            ) : null}

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="group flex h-8 w-full max-w-xs items-center gap-2 rounded-md border border-border bg-surface-muted px-2.5 text-left text-[12px] text-muted transition-colors hover:border-border-strong hover:bg-surface lg:max-w-sm"
            >
              <Search className="size-3.5 shrink-0" />
              <span className="truncate">{tc("searchPlaceholder")}</span>
              <kbd className="ml-auto hidden items-center gap-0.5 rounded border border-border bg-surface px-1.5 py-0.5 font-sans text-[10px] text-muted sm:inline-flex">
                Ctrl K
              </kbd>
            </button>

            <div className="ml-auto flex items-center gap-1.5">
              <Link
                href="/docs"
                className="hidden items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground xl:inline-flex"
                target="_blank"
              >
                <CircleHelp className="size-3.5" /> {t("documentation")}
                <ExternalLink className="size-2.5" />
              </Link>
              <span className="hidden h-4 w-px bg-border xl:block" aria-hidden="true" />
              <ThemeToggle />
              <LocaleSwitcher />
              <Link
                href="/notifications"
                className="relative inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                aria-label={tc("notifications")}
              >
                <Bell className="size-4" />
                {unreadCount > 0 ? (
                  <span className="absolute right-1 top-1 inline-flex size-3.5 items-center justify-center rounded-full bg-critical text-[8px] font-bold leading-none text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={user.name}
                    className="ml-1 inline-flex items-center gap-2 rounded-md py-1 pl-1 pr-2 transition-colors hover:bg-surface-muted"
                  >
                    <Avatar name={user.name} size="sm" />
                    <span className="hidden min-w-0 text-left leading-tight sm:block">
                      <span className="block max-w-[140px] truncate text-[12px] font-medium text-foreground">{user.name}</span>
                      <span className="block max-w-[140px] truncate text-[10px] text-muted">
                        {user.employee?.jobTitle ?? tr(user.roles[0] ?? "EMPLOYEE")}
                      </span>
                    </span>
                    <ChevronDown className="hidden size-3.5 text-muted sm:block" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link href="/profile">
                      <UserRound /> {tc("profile")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/notifications">
                      <Bell /> {tc("notifications")}
                    </Link>
                  </DropdownMenuItem>
                  {canManageSettings ? (
                    <DropdownMenuItem asChild>
                      <Link href="/settings">
                        <Settings2 /> {tc("settings")}
                      </Link>
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem asChild>
                    <Link href="/docs" target="_blank">
                      <BookOpen /> {t("documentation")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    destructive
                    disabled={loggingOut}
                    onSelect={(event) => {
                      event.preventDefault();
                      void handleLogout();
                    }}
                  >
                    <LogOut /> {loggingOut ? tc("loading") : tc("logout")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main id="main-content" className="relative mx-auto w-full max-w-[1560px] flex-1 px-4 py-5 sm:px-5 lg:px-7 lg:py-6">
          <AnimatePresence>
            {navigating ? (
              <motion.div
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none fixed right-5 top-[68px] z-50 rounded-xl border border-border-strong bg-surface/95 px-3.5 py-2 shadow-lg backdrop-blur-md"
              >
                <RouteLoader3D compact label="Switching view…" />
              </motion.div>
            ) : null}
          </AnimatePresence>
          <PageTransition>{children}</PageTransition>
        </main>

        <footer className="no-print border-t border-border bg-surface/60 px-4 py-3 text-[11px] text-muted sm:px-5 lg:px-7">
          <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span className="font-medium text-foreground/80">{tc("appShort")}</span>
              <span>·</span>
              <span>{user.employee?.wing.name ?? "ICT Division"}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/docs" target="_blank" className="transition-colors hover:text-foreground">
                {t("documentation")}
              </Link>
              <Link href="/notifications" className="transition-colors hover:text-foreground">
                {tc("notifications")}
              </Link>
              <Link href="/profile" className="transition-colors hover:text-foreground">
                {tc("profile")}
              </Link>
              <span className="hidden font-mono text-[10.5px] sm:inline">Asia/Dhaka (UTC+6)</span>
            </div>
          </div>
        </footer>
      </div>

      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} permissions={user.permissions} />
    </div>
  );
}
