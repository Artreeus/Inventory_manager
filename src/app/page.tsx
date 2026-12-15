import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  ArrowDownRight,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  FileCode2,
  Layers,
  Lock,
  ShieldCheck,
} from "lucide-react";
import type { RoleKey } from "@prisma/client";
import { getSessionUser } from "@/lib/auth/session";
import { ALL_PERMISSIONS, homeForRoles, ROLE_DEFINITIONS, ROLE_PERMISSIONS } from "@/lib/permissions";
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

const STACK_PILLS = [
  { name: "Next.js 16.5", detail: "App Router · RSC" },
  { name: "React 19", detail: "Server Actions" },
  { name: "TypeScript 5", detail: "Strict Mode" },
  { name: "PostgreSQL", detail: "Neon Serverless" },
  { name: "Prisma 6.12", detail: "Transactional ORM" },
  { name: "Zod 4", detail: "Schema Validation" },
];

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
        {/* 1. Executive Obsidian Hero */}
        <section className="relative isolate overflow-hidden border-b border-white/[0.08] bg-[#06080f] text-white">
          {/* Subtle architectural top spotlight & grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_50%_at_25%_-10%,rgba(99,102,241,0.18),transparent_65%),radial-gradient(ellipse_55%_45%_at_80%_20%,rgba(52,211,153,0.08),transparent_60%)]"
          />
          <div
            aria-hidden="true"
            className="arch-grid-dark pointer-events-none absolute inset-0 -z-10 opacity-45 [mask-image:linear-gradient(180deg,#000_25%,transparent_95%)]"
          />

          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid items-center gap-8 lg:min-h-[min(78svh,730px)] lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
              <div className="relative z-10 max-w-2xl min-w-0 pt-12 sm:pt-20 lg:py-20">
                <div className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.11] bg-white/[0.035] px-3.5 py-1.5 text-xs font-medium text-[#cbd5e1] backdrop-blur-md">
                  <span className="relative flex size-1.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#86efac] opacity-75" />
                    <span aria-hidden="true" className="relative inline-flex size-1.5 rounded-full bg-[#86efac]" />
                  </span>
                  <span>{t("badge")}</span>
                  <span className="hidden h-3 w-px bg-white/15 sm:inline-block" aria-hidden="true" />
                  <span className="hidden font-mono text-[10.5px] text-[#94a3b8] sm:inline">Zero-Trust RBAC</span>
                </div>

                <h1 className="mt-6 max-w-[14.5em] text-[clamp(2.35rem,6vw,4.35rem)] leading-[1.04] font-semibold tracking-[-0.048em] text-balance text-white lg:text-[clamp(3.15rem,4.7vw,4.35rem)]">
                  {t.rich("heroTitle", {
                    accent: (chunks) => (
                      <span className="bg-linear-to-r from-white via-[#d4e0ff] to-[#86efac] bg-clip-text text-transparent forced-colors:text-white">
                        {chunks}
                      </span>
                    ),
                  })}
                </h1>

                <p className="mt-6 max-w-[48ch] text-[15.5px] leading-7 text-[#94a3b8] sm:text-[17px] sm:leading-8">
                  {t("heroSubtitle")}
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-3 sm:gap-4">
                  <Button
                    size="lg"
                    className="group relative h-12 overflow-hidden rounded-full bg-white px-6 font-semibold text-[#06080f] shadow-[0_1px_2px_rgba(0,0,0,0.4),0_0_28px_rgba(255,255,255,0.14)] transition-all hover:-translate-y-0.5 hover:bg-[#f1f5f9] focus-visible:ring-[#86efac]"
                    asChild
                  >
                    <Link href={destination}>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-black/[0.06] to-transparent transition-transform duration-700 group-hover:translate-x-full"
                      />
                      {user ? t("ctaDashboard") : t("ctaLogin")}
                      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </Button>

                  <a
                    href="#preview"
                    className="inline-flex h-12 items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.04] px-5 text-sm font-medium text-white/90 transition-all hover:border-white/25 hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#86efac]"
                  >
                    {t("previewLink")}
                    <ArrowDownRight className="size-4 text-[#86efac]" aria-hidden="true" />
                  </a>

                  <Link
                    href="/docs"
                    className="hidden items-center gap-1.5 px-2 text-sm font-medium text-[#94a3b8] transition-colors hover:text-white xl:inline-flex"
                  >
                    <BookOpen className="size-3.5" aria-hidden="true" />
                    {t("ctaDocs")}
                  </Link>
                </div>
              </div>

              {/* Architectural Instrument Frame around 3D Isometric Crystal Stack */}
              <div className="relative mx-auto -mt-2 w-full max-w-xl min-w-0 lg:mt-0 lg:max-w-none">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 hidden rounded-3xl border border-white/[0.06] lg:block"
                >
                  <span className="absolute -left-px -top-px h-4 w-4 rounded-tl-3xl border-l border-t border-white/25" />
                  <span className="absolute -right-px -top-px h-4 w-4 rounded-tr-3xl border-r border-t border-white/25" />
                  <span className="absolute -bottom-px -left-px h-4 w-4 rounded-bl-3xl border-b border-l border-white/25" />
                  <span className="absolute -bottom-px -right-px h-4 w-4 rounded-br-3xl border-b border-r border-white/25" />
                </div>
                <LandingScene />
              </div>
            </div>

            {/* Executive Telemetry Ribbon */}
            <dl className="relative grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/[0.09] py-6 sm:grid-cols-4 sm:gap-0 sm:divide-x sm:divide-white/[0.09] sm:py-7">
              {[
                { value: "07", label: t("statWings") },
                { value: `0${ROLE_DEFINITIONS.length}`, label: t("statRoles") },
                { value: String(GENERATED_SCHEMA_MODELS.length), label: "Normalised DB models" },
                { value: "EN / বাংলা", label: t("statLanguages") },
              ].map((stat, idx) => (
                <div
                  key={stat.label}
                  className={`flex min-w-0 flex-col-reverse gap-1 ${idx > 0 ? "sm:pl-7" : ""} sm:pr-5`}
                >
                  <dt className="text-[11.5px] text-[#94a3b8] sm:text-xs">{stat.label}</dt>
                  <dd className="font-mono text-xl font-semibold tracking-tight text-white tabular sm:text-2xl">
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* 2. Interactive Operations Preview Stage */}
        <section
          id="preview"
          className="relative scroll-mt-16 border-b border-white/[0.08] bg-[#080c16] py-16 text-white sm:py-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_60%_100%_at_50%_0%,rgba(99,102,241,0.1),transparent)]"
          />
          <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#86efac]">
                  Interactive Console
                </p>
                <h2 className="mt-2.5 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                  {t("previewTitle")}
                </h2>
                <p className="mt-2.5 text-sm leading-6 text-[#94a3b8]">
                  {t("previewDescription")}
                </p>
              </div>
              <p className="font-mono text-[11px] text-white/45">
                Click any tab, wing filter, or record row to inspect state
              </p>
            </div>
            <HeroInteractiveConsole />
          </div>
        </section>

        {/* 3. Editorial Before -> After Operational Control Ledger */}
        <section id="ledger" className="scroll-mt-16 border-b border-border bg-surface py-20 sm:py-28">
          <RevealSection className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[340px_1fr] lg:items-start">
              <div className="min-w-0 lg:sticky lg:top-24">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                  01 / Operational Control
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
                  {t("problemsTitle")}
                </h2>
                <p className="mt-3 text-[14px] leading-6 text-muted">
                  {t("problemsSubtitle")}
                </p>

                <div className="mt-6 rounded-2xl border border-border bg-surface-muted/70 p-5">
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-primary">
                    Architectural Guarantee
                  </p>
                  <p className="mt-2 text-xs leading-5 text-muted">
                    Every asset movement, ticket transition, and administrative update executes inside an ACID PostgreSQL transaction with an immutable audit record.
                  </p>
                </div>
              </div>

              <StaggerGroup className="min-w-0 space-y-3">
                {LEDGER_ITEMS.map((row) => (
                  <StaggerItem
                    key={row.code}
                    className="group rounded-2xl border border-border bg-surface p-5 transition-all hover:border-border-strong hover:shadow-xs"
                  >
                    <div className="grid gap-4 sm:grid-cols-[44px_1fr_1.35fr] sm:items-start">
                      <span className="font-mono text-xs font-semibold text-primary tabular">{row.code}</span>
                      <div className="min-w-0">
                        <span className="inline-block rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-muted">
                          Legacy
                        </span>
                        <p className="mt-2 text-[13px] leading-5 text-muted line-through decoration-border-strong">
                          {row.legacy}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-success">
                          <CheckCircle2 className="size-2.5" />
                          ICT-AMS
                        </span>
                        <p className="mt-2 text-[13.5px] font-medium leading-5 text-foreground">{row.modern}</p>
                      </div>
                    </div>
                  </StaggerItem>
                ))}
              </StaggerGroup>
            </div>
          </RevealSection>
        </section>

        {/* 4. Interactive 5-Stage Service & Custody Workflow */}
        <section id="workflow" className="arch-grid-light scroll-mt-16 border-b border-border bg-surface-muted py-20 sm:py-28">
          <RevealSection className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-10 max-w-2xl">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                02 / Closed-Loop Execution
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
                {t("modulesTitle")}
              </h2>
              <p className="mt-3 text-[14px] leading-6 text-muted">
                Inspect how each requisition moves through validated server state transitions, working-hour SLA timers, and append-only audit recording.
              </p>
            </div>
            <WorkflowStepper />
          </RevealSection>
        </section>

        {/* 5. Interactive 6-Role Access Explorer */}
        <section id="roles" className="scroll-mt-16 border-b border-border bg-surface py-20 sm:py-28">
          <RevealSection className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                  03 / Zero-Trust Scoping
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
                  {t("rolesTitle")}
                </h2>
                <p className="mt-3 text-[14px] leading-6 text-muted">
                  {t("rolesSubtitle")}
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-muted px-3.5 py-1.5 font-mono text-[11px] text-muted">
                <Lock className="size-3.5 text-primary" />
                <span>{ALL_PERMISSIONS.length} granular permission keys</span>
              </div>
            </div>
            <RoleAccessExplorer roles={roleInfos} />
          </RevealSection>
        </section>

        {/* 6. Obsidian Architecture & Engineering Assurance Bento */}
        <section
          id="architecture"
          className="relative scroll-mt-16 overflow-hidden border-b border-white/[0.08] bg-[#06080f] py-20 text-white sm:py-28"
        >
          <div className="arch-grid-dark pointer-events-none absolute inset-0 opacity-45" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-white/20 to-transparent"
          />
          <RevealSection className="relative mx-auto max-w-6xl px-5 sm:px-8">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#86efac]">
                  04 / Architecture &amp; Assurance
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                  {t("stackTitle")}
                </h2>
              </div>
              <Link
                href="/docs"
                className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-2 font-mono text-xs text-white/85 transition-all hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
              >
                Explore full technical docs <ArrowRight className="size-3.5" />
              </Link>
            </div>

            {/* Technology Stack Strip */}
            <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {STACK_PILLS.map((tech) => (
                <div
                  key={tech.name}
                  className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-3"
                >
                  <p className="text-xs font-semibold text-white">{tech.name}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#94a3b8]">{tech.detail}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <div className="relative min-w-0 overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.025] p-6 sm:p-7 lg:col-span-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-emerald-400/30 to-transparent"
                />
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#86efac]">
                  <ShieldCheck className="size-4" /> SECURITY &amp; CONCURRENCY CONTROLS
                </div>
                <h3 className="mt-3 text-xl font-semibold tracking-tight text-white">
                  Built for auditability and isolation
                </h3>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {[
                    { k: "PASSWORD AUTH", v: "Node scrypt + timingSafeEqual + 5-attempt lockout" },
                    { k: "ROW LOCKING", v: "SELECT ... FOR UPDATE prevents conflicting custody" },
                    { k: "FILE SECURITY", v: "Magic-byte checks + 40-hex keys + auth downloads" },
                    { k: "EXPORT SAFETY", v: "Formula-injection neutralization on CSV & Excel XML" },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className="rounded-xl border border-white/[0.08] bg-[#04060c]/80 p-3.5"
                    >
                      <p className="font-mono text-[10px] font-semibold text-[#a5b4fc]">{item.k}</p>
                      <p className="mt-1.5 text-xs leading-5 text-white/75">{item.v}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.025] p-6 sm:p-7 lg:col-span-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-indigo-400/30 to-transparent"
                />
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#a5b4fc]">
                    <Layers className="size-4" /> BILINGUAL TYPOGRAPHY
                  </div>
                  <h3 className="mt-3 text-xl font-semibold tracking-tight text-white">
                    English &amp; বাংলা First-Class
                  </h3>
                  <p className="mt-2 text-xs leading-5 text-[#94a3b8]">
                    Language-independent database enums paired with full Bangla &amp; English UI, offline-bundled WOFF2 fonts, and Asia/Dhaka locale formatting.
                  </p>
                </div>
                <div className="mt-5 space-y-2.5 rounded-xl border border-white/[0.08] bg-[#04060c]/80 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans font-medium text-white/95">Operational Asset Register</span>
                    <span className="font-mono text-[10px] text-white/40">Inter</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                    <span className="text-white/90">কেন্দ্রীভূত আইসিটি সম্পদ তালিকা</span>
                    <span className="font-mono text-[10px] text-white/40">Noto Sans BN</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                    <span className="font-mono text-[#a5b4fc]">ICT-REQ-2026-00001</span>
                    <span className="font-mono text-[10px] text-white/40">JetBrains Mono</span>
                  </div>
                </div>
              </div>

              <Link
                href="/docs#erd"
                className="group flex items-start justify-between gap-4 rounded-2xl border border-white/[0.09] bg-white/[0.025] p-6 transition-all hover:border-[#6382ff]/45 hover:bg-white/[0.045] lg:col-span-6"
              >
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#a5b4fc]">
                    <Database className="size-4" /> PRISMA-GENERATED ERD
                  </div>
                  <p className="mt-2.5 text-base font-semibold text-white">
                    {GENERATED_SCHEMA_MODELS.length} Normalised PostgreSQL Models
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-[#94a3b8]">
                    Inspect the live entity relationship diagram generated directly from prisma/schema.prisma.
                  </p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </Link>

              <Link
                href="/docs#api"
                className="group flex items-start justify-between gap-4 rounded-2xl border border-white/[0.09] bg-white/[0.025] p-6 transition-all hover:border-emerald-400/40 hover:bg-white/[0.045] lg:col-span-6"
              >
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold text-[#86efac]">
                    <FileCode2 className="size-4" /> OPENAPI 3.1 SPECIFICATION
                  </div>
                  <p className="mt-2.5 text-base font-semibold text-white">
                    {API_ENDPOINTS.length} Scoped REST Endpoints
                  </p>
                  <p className="mt-1.5 text-xs leading-5 text-[#94a3b8]">
                    Browse endpoint contracts, permission requirements, error codes and OpenAPI JSON.
                  </p>
                </div>
                <ArrowRight className="size-4 shrink-0 text-white/40 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </Link>
            </div>
          </RevealSection>
        </section>

        {/* 7. Minimalist Hairline FAQ + Executive Pre-Footer CTA */}
        <section className="bg-surface py-20 sm:py-28">
          <RevealSection className="mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[320px_1fr]">
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                  05 / Governance FAQ
                </p>
                <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
                  {t("faqTitle")}
                </h2>
                <p className="mt-3 text-[13.5px] leading-6 text-muted">
                  Architectural decisions behind wing scoping, SLA timekeeping, and public portal isolation.
                </p>
              </div>
              <div className="min-w-0">
                <FaqAccordion items={FAQS} />
              </div>
            </div>

            {/* Executive Pre-Footer CTA Card */}
            <div className="relative mt-20 overflow-hidden rounded-3xl border border-white/10 bg-[#06080f] p-8 text-white shadow-xl sm:p-12">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_80%_0%,rgba(99,102,241,0.22),transparent_65%),radial-gradient(ellipse_40%_60%_at_10%_100%,rgba(52,211,153,0.12),transparent_60%)]"
              />
              <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                <div className="max-w-xl">
                  <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#86efac]">
                    <Cpu className="size-3.5" /> Ready for Operational Review
                  </p>
                  <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
                    Accountable ICT governance, verified end-to-end.
                  </h2>
                  <p className="mt-2.5 text-sm leading-6 text-[#94a3b8]">
                    Sign in to explore role-scoped dashboards across all six tiers, or review the live schema ERD and OpenAPI documentation.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-3 lg:flex-nowrap">
                  <Button
                    size="lg"
                    className="h-12 rounded-full bg-white px-6 font-semibold text-[#06080f] hover:bg-[#f1f5f9]"
                    asChild
                  >
                    <Link href={destination}>
                      {user ? t("ctaDashboard") : t("ctaLogin")}
                      <ArrowRight className="size-4" />
                    </Link>
                  </Button>
                  <Button
                    size="lg"
                    variant="secondary"
                    className="h-12 rounded-full border border-white/15 bg-white/[0.05] px-5 font-medium text-white hover:bg-white/10"
                    asChild
                  >
                    <Link href="/docs">
                      <BookOpen className="size-4 text-[#a5b4fc]" />
                      {t("ctaDocs")}
                    </Link>
                  </Button>
                </div>
              </div>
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
