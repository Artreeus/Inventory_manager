import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Layers3, Workflow, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRoles } from "@/lib/permissions";
import { Brand } from "@/components/layout/brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LoginForm } from "@/components/auth/login-form";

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
      <aside className="sidebar-grid relative hidden overflow-hidden bg-sidebar px-10 py-8 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-32 -top-24 size-96 rounded-full bg-[#3450d3]/20 blur-3xl" />
        <div className="relative flex items-center justify-between">
          <Brand inverse href="/" subtitle="National Administrative Complex" />
          <Link href="/docs" className="inline-flex items-center gap-1 text-[11px] text-white/50 transition-colors hover:text-white">
            System documentation <ArrowUpRight className="size-3" />
          </Link>
        </div>

        <div className="relative max-w-lg py-10">
          <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-white/35">Enterprise ICT operations</p>
          <h2 className="text-[30px] font-semibold leading-[1.15] tracking-tight text-white">
            One accountable record for every asset and every service request.
          </h2>
          <p className="mt-4 max-w-md text-[13px] leading-6 text-white/55">{tm("description")}</p>

          <div className="mt-9 grid gap-4">
            {[
              { icon: Layers3, title: "Complete asset lifecycle", text: "Registration, assignment, transfer, maintenance and disposal — with immutable history." },
              { icon: Workflow, title: "Service desk that closes the loop", text: "Unique ticket numbers, SLA targets, technician workflow and employee confirmation." },
              { icon: ShieldCheck, title: "Accountable by design", text: "Role-based access, wing-level scoping and an append-only audit trail." },
            ].map((item) => (
              <div key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5">
                  <item.icon className="size-4 text-white/70" />
                </span>
                <div>
                  <p className="text-[12px] font-medium text-white/90">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-white/40">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/10 pt-5 text-[10px] uppercase tracking-wider text-white/30">
          <span>Seven wings · Six roles · One operational record</span>
          <span>ICT Division</span>
        </div>
      </aside>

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
