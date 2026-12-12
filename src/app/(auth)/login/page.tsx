import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ArrowUpRight } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRoles } from "@/lib/permissions";
import { Brand } from "@/components/layout/brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LoginForm } from "@/components/auth/login-form";
import { LoginShowcase } from "@/components/auth/login-showcase";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getSessionUser();
  if (user) redirect(user.mustChangePassword ? "/profile" : homeForRoles(user.roles));
  const params = await searchParams;
  const tm = await getTranslations("meta");

  const showDemoAccounts = process.env.SHOW_DEMO_ACCOUNTS !== "false";
  const demoAccounts = showDemoAccounts
    ? [
        { email: "super.admin@example.org", role: "SUPER_ADMIN" },
        { email: "ict.admin@example.org", role: "ICT_ADMIN" },
        { email: "tech.rahim@example.org", role: "TECHNICIAN" },
        { email: "wing1.admin@example.org", role: "WING_ADMIN" },
        { email: "employee.w1.1@example.org", role: "EMPLOYEE" },
        { email: "auditor@example.org", role: "MANAGEMENT" },
      ]
    : [];
  const demoPassword = showDemoAccounts ? process.env.SEED_DEFAULT_PASSWORD || "DevPass!2026" : undefined;

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.08fr_1fr]">
      <LoginShowcase description={tm("description")} />

      <main className="relative flex min-h-dvh flex-col overflow-hidden bg-background dark:bg-[#080b16]">
        {/* Subtle architectural grid & landing-matched radial lighting */}
        <div aria-hidden="true" className="arch-grid-light pointer-events-none absolute inset-0 opacity-60 dark:opacity-45" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-8 size-96 rounded-full bg-[#b6c8ff]/20 blur-3xl dark:bg-[#19244d]/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-8 size-80 rounded-full bg-[#a7f2d8]/20 blur-3xl dark:bg-[#88eddd]/10"
        />

        <div className="relative z-10 flex items-center justify-between px-5 py-4 lg:px-8">
          <div className="lg:hidden">
            <Brand href="/" />
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-surface/80 px-3 py-1 text-[11px] font-medium text-muted backdrop-blur-sm transition-colors hover:border-border-strong hover:text-foreground dark:border-white/12 dark:bg-white/[0.04] dark:text-[#c2cdfb] dark:hover:border-[#a7f2d8]/40 dark:hover:text-white"
            >
              Public portal <ArrowUpRight className="size-3" />
            </Link>
            <ThemeToggle />
            <LocaleSwitcher />
          </div>
        </div>

        <div className="relative z-10 flex flex-1 items-center justify-center px-5 py-6 lg:px-10">
          <LoginForm next={params?.next} demoAccounts={demoAccounts} demoPassword={demoPassword} />
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-surface/60 px-5 py-3.5 text-[10.5px] text-muted backdrop-blur-sm dark:border-white/10 dark:bg-[#080b16]/70 dark:text-[#a7b3d2] lg:px-8">
          <span>ICT Asset &amp; Service Management System</span>
          <span className="flex items-center gap-3.5">
            <Link href="/docs" className="transition-colors hover:text-foreground dark:hover:text-white">
              Documentation
            </Link>
            <Link href="/docs#security" className="transition-colors hover:text-foreground dark:hover:text-white">
              Security
            </Link>
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground/80 dark:text-[#ecf0ff]">
              <span className="size-1.5 rounded-full bg-[#10b981] dark:bg-[#9af5d9] dark:shadow-[0_0_10px_#80efcbb3]" />
              Operational
            </span>
          </span>
        </div>
      </main>
    </div>
  );
}
