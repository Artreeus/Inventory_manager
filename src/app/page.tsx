import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowDownRight, ArrowRight, Database, FileCode2, ShieldCheck } from "lucide-react";
import type { RoleKey } from "@prisma/client";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRoles, ROLE_DEFINITIONS, ROLE_PERMISSIONS } from "@/lib/permissions";
import { GENERATED_SCHEMA_MODELS } from "@/lib/generated-erd";
import { API_ENDPOINTS } from "@/lib/openapi";
import { Button } from "@/components/ui/button";
import { RevealSection, StaggerGroup, StaggerItem } from "@/components/ui/motion";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";
import { LandingScene } from "@/components/public/landing-scene";
import {
  FaqAccordion,
  HeroInteractiveConsole,
  RoleAccessExplorer,
  WorkflowStepper,
  type PublicRoleInfo,
} from "@/components/public/landing-showcase";

const LEDGER_ITEMS = [
  {
    code: "01",
    legacy: "Disconnected wing spreadsheets & manual ledgers",
    modern: "Centralised PostgreSQL inventory with unique category-prefixed Asset IDs (ICT-CPU-YYYY-NNNN)",
  },
  {
    code: "02",
    legacy: "Unclear equipment custody and undocumented room moves",
    modern: "Immutable custody timeline with handover acknowledgement & FOR UPDATE transactional locks",
  },
  {
    code: "03",
    legacy: "Simultaneous conflicting asset transfers across wings",
    modern: "Approval-gated transfer workflow blocking duplicate pending requests inside database transactions",
  },
  {
    code: "04",
    legacy: "Missed phone calls and forgotten technical requests",
    modern: "Online self-service requisitions with atomic sequential tickets (ICT-REQ-YYYY-NNNNN)",
  },
  {
    code: "05",
    legacy: "Unmeasured technician response & silent ticket closures",
    modern: "Asia/Dhaka working-hour SLA deadlines, mandatory resolution notes, and requester confirmation",
  },
  {
    code: "06",
    legacy: "No institutional visibility across seven wings",
    modern: "22 live reports, formula-safe CSV/Excel exports, and an append-only security audit trail",
  },
];

const ROLE_META: Record<
  RoleKey,
  { scopeTag: string; allowed: string[]; denied: string[] }
> = {
  SUPER_ADMIN: {
    scopeTag: "Global · Full Governance",
    allowed: [
      "Manage all users, roles and dynamic permission matrices",
      "Configure wings, departments, rooms, categories and SLAs",
      "Full asset, service desk, reporting and audit oversight",
    ],
    denied: [
      "Cannot edit or delete historical audit log entries",
      "Cannot deactivate their own active administrator account",
    ],
  },
  ICT_ADMIN: {
    scopeTag: "Global · ICT Operations",
    allowed: [
      "Register, assign, transfer, maintain and retire ICT assets",
      "Triage tickets, assign technicians and adjust priorities",
      "Generate organisation-wide asset and service reports",
    ],
    denied: [
      "Cannot modify global role permission matrices or system secrets",
      "Cannot alter immutable audit log history",
    ],
  },
  TECHNICIAN: {
    scopeTag: "Assigned Queue · Support",
    allowed: [
      "Accept assigned tickets, update progress and record repairs",
      "Author internal ICT troubleshooting notes hidden from requesters",
      "Inspect relevant asset specifications and maintenance logs",
    ],
    denied: [
      "Cannot close a ticket without mandatory resolution notes",
      "Cannot register, dispose or transfer inventory outside repairs",
    ],
  },
  WING_ADMIN: {
    scopeTag: "Single Wing · Scoped",
    allowed: [
      "View assets, employees and service requests within own wing",
      "Submit service requisitions on behalf of wing staff",
      "Export wing-scoped operational inventory & SLA reports",
    ],
    denied: [
      "Blocked from viewing or querying other wings' restricted records",
      "Blocked from internal ICT technician notes and global settings",
    ],
  },
  EMPLOYEE: {
    scopeTag: "Self-Service · Personal Scope",
    allowed: [
      "View assigned equipment and acknowledge handovers",
      "Submit service requisitions, track status and post public replies",
      "Confirm resolution with feedback or reopen unresolved tickets",
    ],
    denied: [
      "Blocked from other employees' tickets and asset inventory",
      "Blocked from internal ICT notes, admin tools and inventory edits",
    ],
  },
  MANAGEMENT: {
    scopeTag: "Organisation-Wide · Read-Only",
    allowed: [
      "Inspect asset valuation, maintenance spend and SLA compliance",
      "Review wing-wise demand, technician workload and audit trail",
      "Export permission-approved CSV, Excel and print reports",
    ],
    denied: [
      "Zero mutating permissions on assets, tickets, users or settings",
      "Cannot reassign tickets or alter operational records",
    ],
  },
};

const FAQS = [
  {
    q: "How are the seven administrative wings structured?",
    a: "Wings are database-driven records (Wing 01–Wing 07 by default) that administrators can rename, reorder, or expand at any time. Each wing owns departments, physical rooms, employee profiles, and assigned ICT equipment.",
  },
  {
    q: "How does the system prevent horizontal privilege escalation between wings?",
    a: "Every query in services and REST API routes passes through centralised scope builders (assetScopeWhere, ticketScopeWhere, employeeScopeWhere). Wing coordinators only match records inside their wingId, and employees only match their own assignments and requests.",
  },
  {
    q: "How are working-hour SLA deadlines calculated?",
    a: "SLA targets are computed in Asia/Dhaka working time (configured default 09:00–17:00, Sunday–Thursday), automatically skipping Friday/Saturday weekends, configured holidays, and approved On-Hold durations.",
  },
  {
    q: "Does the public portal or documentation expose any institutional inventory?",
    a: "No. Both / and /docs render static architectural specifications, live schema metadata, and illustrative UI previews without querying sensitive employee, asset, or ticket tables.",
  },
];

export default async function PublicLandingPage() {
  const user = await getSessionUser();
  const t = await getTranslations("landing");
  const tr = await getTranslations("roles");
  const tc = await getTranslations("common");
  const destination = user ? homeForRoles(user.roles) : "/login";

  const roleInfos: PublicRoleInfo[] = ROLE_DEFINITIONS.map((def) => ({
    key: def.key,
    label: tr(def.key),
    description: def.description,
    scopeTag: ROLE_META[def.key].scopeTag,
    allowed: ROLE_META[def.key].allowed,
    denied: ROLE_META[def.key].denied,
    permissionCount: ROLE_PERMISSIONS[def.key].length,
  }));

  return (
    <div id="top" className="min-h-dvh bg-surface text-foreground">
      <PublicHeader
        ctaHref={destination}
        ctaLabel={user ? t("ctaDashboard") : t("ctaLogin")}
        docsLabel={t("ctaDocs")}
        appShort={tc("appShort")}
        activePage="landing"
      />

      <main>
        <section className="relative isolate overflow-hidden border-b border-white/10 bg-[#080b16] text-white">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_24%,#19244d_0%,transparent_57%),radial-gradient(ellipse_at_0%_72%,#121c30_0%,transparent_57%)]" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-10 -z-10 size-[420px] rounded-full bg-[#4f6bff]/18 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-8 -z-10 size-80 rounded-full bg-[#9af5d9]/10 blur-3xl" />
          <div aria-hidden="true" className="arch-grid-dark pointer-events-none absolute inset-0 -z-10 opacity-50 [mask-image:linear-gradient(180deg,#000,transparent_90%)]" />

          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid items-center lg:min-h-[min(76svh,710px)] lg:grid-cols-[1.05fr_1fr]">
              <div className="relative z-10 max-w-2xl min-w-0 pt-11 sm:pt-20 lg:py-16">
                <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#c2cdfb] backdrop-blur-sm sm:text-xs">
                  <span className="relative flex size-1.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#9af5d9] opacity-75" />
                    <span aria-hidden="true" className="relative inline-flex size-1.5 rounded-full bg-[#9af5d9] shadow-[0_0_12px_#80efcbb3]" />
                  </span>
                  {t("badge")}
                </p>
                <h1 className="mt-5 max-w-[14em] text-[clamp(2.45rem,6.3vw,4.5rem)] leading-[1.03] font-semibold tracking-[-0.062em] text-balance text-[#f6f7ff] lg:text-[clamp(3.25rem,5.1vw,4.5rem)]">
                  {t.rich("heroTitle", {
                    accent: (chunks) => (
                      <span className="bg-linear-to-r from-[#b6c8ff] via-[#c5bbff] to-[#9ee8e1] bg-clip-text text-transparent forced-colors:text-white">
                        {chunks}
                      </span>
                    ),
                  })}
                </h1>
                <p className="mt-5 max-w-[44ch] text-base leading-7 text-[#b8c1dc] sm:mt-6 sm:text-[17px] sm:leading-8">
                  {t("heroSubtitle")}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-3 sm:gap-x-5">
                  <Button
                    size="lg"
                    className="group relative h-12 overflow-hidden rounded-full bg-[#a7f2d8] px-6 font-semibold text-[#0f231f] shadow-[0_0_26px_#89edc440] transition-all hover:-translate-y-0.5 hover:bg-[#c0f9e6] hover:shadow-[0_0_34px_#89edc466] focus-visible:ring-[#b5f8e2]"
                    asChild
                  >
                    <Link href={destination}>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/45 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                      />
                      {user ? t("ctaDashboard") : t("ctaLogin")}
                      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </Button>
                  <a href="#preview" className="inline-flex min-h-11 items-center gap-2 rounded-md px-1 text-sm font-medium text-[#e8edff] transition-colors hover:text-[#a7f2d8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#b5f8e2]">
                    {t("previewLink")}
                    <ArrowDownRight className="size-4" aria-hidden="true" />
                  </a>
                </div>
              </div>
              <div className="relative mx-auto -mt-1 w-full max-w-xl min-w-0 sm:-mt-4 lg:mt-0 lg:max-w-none">
                <LandingScene />
              </div>
            </div>

            <dl className="relative grid grid-cols-3 gap-3 border-t border-white/12 py-5 sm:gap-8 sm:py-7">
              {[
                { value: "7", label: t("statWings") },
                { value: String(ROLE_DEFINITIONS.length), label: t("statRoles") },
                { value: "EN / বাংলা", label: t("statLanguages") },
              ].map((stat) => (
                <div key={stat.label} className="flex min-w-0 flex-col-reverse gap-1">
                  <dt className="text-[11px] text-[#a7b3d2] sm:text-sm">{stat.label}</dt>
                  <dd className="text-lg font-semibold leading-tight tracking-tight text-[#ecf0ff] sm:text-2xl">{stat.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="preview" className="scroll-mt-16 border-b border-white/10 bg-[#0c1221] py-12 text-white sm:py-16">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-5">
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{t("previewTitle")}</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#b8c1dc]">
                {t("previewDescription")}
              </p>
            </div>
            <HeroInteractiveConsole />
          </div>
        </section>

        {/* 2. Editorial Before -> After Ledger */}
        <section id="ledger" className="border-b border-border bg-surface py-16 sm:py-20">
          <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                  01 / Operational Control
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                  {t("problemsTitle")}
                </h2>
                <p className="mt-2 text-[13.5px] leading-6 text-muted">
                  {t("problemsSubtitle")}
                </p>
              </div>

              <StaggerGroup className="min-w-0 divide-y divide-border border-y border-border">
                {LEDGER_ITEMS.map((row) => (
                  <StaggerItem key={row.code} className="grid gap-3 py-4 sm:grid-cols-[44px_1fr_1.25fr] sm:items-baseline">
                    <span className="font-mono text-xs font-semibold text-primary tabular">{row.code}</span>
                    <p className="text-[13px] font-medium text-muted line-through decoration-border-strong">{row.legacy}</p>
                    <p className="text-[13.5px] font-medium text-foreground">{row.modern}</p>
                  </StaggerItem>
                ))}
              </StaggerGroup>
            </div>
          </RevealSection>
        </section>

        {/* 3. Interactive 5-Stage Service & Custody Workflow */}
        <section id="workflow" className="arch-grid-light border-b border-border bg-surface-muted py-16 sm:py-20">
          <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                02 / Closed-Loop Execution
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {t("modulesTitle")}
              </h2>
              <p className="mt-2 text-[13.5px] leading-6 text-muted">
                Inspect how each requisition moves through validated server state transitions, SLA timers, and audit recording.
              </p>
            </div>
            <WorkflowStepper />
          </RevealSection>
        </section>

        {/* 4. Interactive 6-Role Access Explorer */}
        <section id="roles" className="border-b border-border bg-surface py-16 sm:py-20">
          <RevealSection className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                03 / Zero-Trust Scoping
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {t("rolesTitle")}
              </h2>
              <p className="mt-2 text-[13.5px] leading-6 text-muted">
                {t("rolesSubtitle")}
              </p>
            </div>
            <RoleAccessExplorer roles={roleInfos} />
          </RevealSection>
        </section>

        {/* 5. Obsidian Architecture & Engineering Bento */}
        <section id="architecture" className="relative overflow-hidden border-b border-white/10 bg-[#080c14] py-16 text-white sm:py-20">
          <div className="arch-grid-dark pointer-events-none absolute inset-0 opacity-60" />
          <RevealSection className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8ea2ff]">
                  04 / Architecture &amp; Assurance
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
                  {t("stackTitle")}
                </h2>
              </div>
              <Link
                href="/docs"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#9db0ff] hover:text-white"
              >
                Explore full technical docs <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-6 lg:col-span-7">
                <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-300">
                  <ShieldCheck className="size-4" /> SECURITY &amp; CONCURRENCY CONTROLS
                </div>
                <h3 className="mt-3 text-lg font-semibold text-white">Built for auditability and isolation</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[
                    { k: "PASSWORD AUTH", v: "Node scrypt + timingSafeEqual + 5-attempt lockout" },
                    { k: "ROW LOCKING", v: "SELECT ... FOR UPDATE prevents conflicting custody" },
                    { k: "FILE SECURITY", v: "Magic-byte checks + 40-hex keys + auth downloads" },
                    { k: "EXPORT SAFETY", v: "Formula-injection neutralization on CSV & Excel XML" },
                  ].map((item) => (
                    <div key={item.k} className="rounded-lg border border-white/10 bg-black/30 p-3">
                      <p className="font-mono text-[10px] text-[#8ea2ff]">{item.k}</p>
                      <p className="mt-1 text-xs leading-5 text-white/75">{item.v}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-6 lg:col-span-5">
                <p className="font-mono text-[11px] text-[#8ea2ff]">BILINGUAL TYPOGRAPHY</p>
                <h3 className="mt-3 text-lg font-semibold text-white">English &amp; বাংলা First-Class</h3>
                <p className="mt-2 text-xs leading-5 text-white/65">
                  Language-independent database enums paired with full Bangla &amp; English UI, forms, notifications, and Asia/Dhaka locale formatting.
                </p>
                <div className="mt-5 space-y-2 rounded-lg border border-white/10 bg-black/30 p-3.5 text-xs">
                  <p className="font-sans text-white/90">Inter · Operational Asset Register</p>
                  <p className="text-white/85">Noto Sans Bengali · কেন্দ্রীভূত আইসিটি সম্পদ তালিকা</p>
                  <p className="font-mono text-[#9db0ff]">JetBrains Mono · ICT-REQ-2026-00001</p>
                </div>
              </div>

              <Link
                href="/docs#erd"
                className="group flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-[#5d77f5]/50 hover:bg-white/[0.05] lg:col-span-6"
              >
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#8ea2ff]">
                    <Database className="size-4" /> PRISMA-GENERATED ERD
                  </div>
                  <p className="mt-2 text-base font-semibold text-white">
                    {GENERATED_SCHEMA_MODELS.length} Normalised PostgreSQL Models
                  </p>
                  <p className="mt-1 text-xs leading-5 text-white/60">
                    Inspect the live entity relationship diagram generated directly from prisma/schema.prisma.
                  </p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </Link>

              <Link
                href="/docs#api"
                className="group flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-[#5d77f5]/50 hover:bg-white/[0.05] lg:col-span-6"
              >
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-300">
                    <FileCode2 className="size-4" /> OPENAPI 3.1 SPECIFICATION
                  </div>
                  <p className="mt-2 text-base font-semibold text-white">
                    {API_ENDPOINTS.length} Scoped REST Endpoints
                  </p>
                  <p className="mt-1 text-xs leading-5 text-white/60">
                    Browse endpoint contracts, permission requirements, error codes and OpenAPI JSON.
                  </p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </Link>
            </div>
          </RevealSection>
        </section>

        {/* 6. Minimalist Hairline FAQ */}
        <section className="bg-surface py-16 sm:py-20">
          <RevealSection className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[300px_1fr]">
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
                05 / Governance FAQ
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
                {t("faqTitle")}
              </h2>
            </div>
            <div className="min-w-0">
              <FaqAccordion items={FAQS} />
            </div>
          </RevealSection>
        </section>
      </main>

      <PublicFooter
        ctaHref={destination}
        ctaLabel={user ? t("ctaDashboard") : t("ctaLogin")}
        docsLabel={t("ctaDocs")}
        appShort={tc("appShort")}
        footerNote={t("footerNote")}
        modelCount={GENERATED_SCHEMA_MODELS.length}
        endpointCount={API_ENDPOINTS.length}
      />
    </div>
  );
}
