import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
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
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <LoginShowcase description={tm("description")} />

      <main className="relative flex min-h-dvh flex-col bg-surface">
        <div className="flex items-center justify-between px-5 py-4 lg:px-8">
          <div className="lg:hidden">
            <Brand href="/" />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/" className="text-[11px] font-medium text-muted hover:text-foreground">
              Public portal
            </Link>
            <ThemeToggle />
            <LocaleSwitcher />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-5 py-8 lg:px-10">
          <LoginForm next={params?.next} demoAccounts={demoAccounts} demoPassword={demoPassword} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-4 text-[10px] text-muted lg:px-8">
          <span>ICT Asset &amp; Service Management System</span>
          <span className="flex items-center gap-3">
            <Link href="/docs" className="hover:text-foreground">
              Documentation
            </Link>
            <Link href="/docs#security" className="hover:text-foreground">
              Security
            </Link>
            <span className="inline-flex items-center gap-1">
              <span className="size-1.5 rounded-full bg-emerald-500" /> Operational
            </span>
          </span>
        </div>
      </main>
    </div>
  );
}
