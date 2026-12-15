"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useSpring } from "motion/react";
import { ArrowRight, BookOpen, FileCode2, Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Brand } from "@/components/layout/brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type NavItem = {
  id: string;
  href: string;
  label: string;
  isRoute?: boolean;
};

export function PublicHeader({
  ctaHref,
  ctaLabel,
  docsLabel,
  appShort,
  activePage = "landing",
}: {
  ctaHref: string;
  ctaLabel: string;
  docsLabel: string;
  appShort: string;
  activePage?: "landing" | "docs";
}) {
  const t = useTranslations("landing");
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isLanding = activePage === "landing";
  const [activeId, setActiveId] = useState<string>(isLanding ? "" : "overview");

  const navItems: NavItem[] = useMemo(
    () =>
      isLanding
        ? [
            { id: "ledger", href: "#ledger", label: t("navCapabilities") },
            { id: "workflow", href: "#workflow", label: t("navWorkflow") },
            { id: "roles", href: "#roles", label: t("navAccess") },
            { id: "architecture", href: "#architecture", label: t("navArchitecture") },
          ]
        : [
            { id: "overview", href: "/", label: t("navOverview"), isRoute: true },
            { id: "erd", href: "#erd", label: t("navErd") },
            { id: "rbac", href: "#rbac", label: t("navRbac") },
            { id: "api", href: "#api", label: t("navApi") },
          ],
    [isLanding, t],
  );

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 12);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const ids = navItems.filter((item) => !item.isRoute).map((item) => item.id);
    if (ids.length === 0) return;

    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.05, 0.25] },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [navItems]);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b border-white/[0.08] text-white transition-all duration-200",
        scrolled
          ? "bg-[#06080f]/88 shadow-[0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl"
          : "bg-[#06080f]",
      )}
    >
      <div className={cn(
        "mx-auto flex h-14 max-w-7xl items-center justify-between gap-1.5 px-3 max-[360px]:px-2 sm:gap-4 sm:px-8",
      )}>
        <div className="flex min-w-0 items-center gap-5 max-[360px]:shrink-0">
          <div className="hidden sm:block">
            <Brand inverse href="/" subtitle={activePage === "docs" ? t("footerDocs") : appShort} />
          </div>
          <div className="sm:hidden">
            <Brand inverse compact href="/" />
          </div>

          <nav
            className="hidden items-center gap-0.5 rounded-lg border border-white/10 bg-white/[0.03] p-0.5 lg:flex"
            aria-label="Public navigation"
          >
            {navItems.map((item) => {
              const active = activeId === item.id;
              const classes = cn(
                "relative rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors",
                active ? "text-white" : "text-white/60 hover:text-white",
              );
              const content = (
                <>
                  {active ? (
                    <motion.span
                      layoutId="public-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-md bg-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                      aria-hidden="true"
                    />
                  ) : null}
                  <span className="relative z-10">{item.label}</span>
                </>
              );

              return item.isRoute ? (
                <Link key={item.id} href={item.href} className={classes}>
                  {content}
                </Link>
              ) : (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={() => setActiveId(item.id)}
                  className={classes}
                >
                  {content}
                </a>
              );
            })}
          </nav>
        </div>

        <div className={cn(
          "flex shrink-0 items-center gap-1.5 sm:gap-2.5",
          "max-[360px]:grid max-[360px]:min-w-0 max-[360px]:shrink max-[360px]:grid-cols-[auto_auto_minmax(0,1fr)_auto] max-[360px]:gap-1",
        )}>
          {isLanding ? (
            <Link
              href="/docs"
              className="hidden items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-1.5 text-[12px] font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              <BookOpen className="size-3.5 text-[#8ea2ff]" />
              <span>{docsLabel}</span>
            </Link>
          ) : null}
          <ThemeToggle inverse />
          <LocaleSwitcher inverse />
          <Button
            size="sm"
            className={cn(
              "max-w-[132px] rounded-full border-0 bg-white px-3 text-[11.5px] font-semibold text-[#06080f] shadow-none hover:bg-[#f1f5f9] sm:max-w-none sm:px-3.5 sm:text-xs",
              "max-[360px]:px-2",
            )}
            asChild
          >
            <Link href={ctaHref} aria-label={ctaLabel}>
              <span className="truncate">{ctaLabel}</span>
              <ArrowRight className="size-3.5 max-[360px]:hidden" />
            </Link>
          </Button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? t("menuClose") : t("menuOpen")}
            className={cn(
              "inline-flex size-8 items-center justify-center rounded-md border border-white/12 bg-white/5 text-white/80 transition-colors hover:bg-white/10 hover:text-white",
              "lg:hidden",
            )}
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* Scroll reading progress bar */}
      <motion.div
        style={{ scaleX: progress }}
        className="h-[1.5px] w-full origin-left bg-gradient-to-r from-[#5d77f5] via-[#8ea2ff] to-[#34d399]"
        aria-hidden="true"
      />

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-white/10 bg-[#070b13] lg:hidden"
          >
            <nav className="mx-auto max-w-6xl space-y-1 px-3 py-3" aria-label="Mobile public navigation">
              {navItems.map((item) =>
                item.isRoute ? (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between rounded-md px-3 py-2 text-[13px] font-medium text-white/80 hover:bg-white/5 hover:text-white"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="size-3.5 text-white/40" />
                  </Link>
                ) : (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      setActiveId(item.id);
                      setMobileOpen(false);
                    }}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2 text-[13px] font-medium hover:bg-white/5 hover:text-white",
                      activeId === item.id ? "bg-white/10 text-white" : "text-white/75",
                    )}
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="size-3.5 text-white/40" />
                  </a>
                ),
              )}

              <div className="my-2 border-t border-white/10 pt-2">
                <Link
                  href="/docs"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-medium text-white/80 hover:bg-white/5 hover:text-white"
                >
                  <BookOpen className="size-3.5 text-[#8ea2ff]" />
                  <span>{docsLabel}</span>
                </Link>
                <a
                  href="/api/openapi"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-3 py-2 font-mono text-[12px] text-white/65 hover:bg-white/5 hover:text-white"
                >
                  <FileCode2 className="size-3.5 text-emerald-300" />
                  <span>OpenAPI 3.1 JSON</span>
                </a>
              </div>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
