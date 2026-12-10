"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Boxes, Check, Link2, Minus, Search, ShieldCheck, TicketCheck } from "lucide-react";
import { MermaidViewer } from "@/components/diagrams/mermaid-viewer";
import type { ApiDocEntry } from "@/lib/openapi";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ORG_DIAGRAM = `flowchart TD
  ORG["Organisation (Configurable)"] --> W1["Wing 01..07 (Configurable)"]
  W1 --> D1["Departments"]
  D1 --> R1["Rooms / Locations"]
  D1 --> E1["Employee Profiles"]
  R1 --> A1["Room-Assigned Assets"]
  E1 --> A2["Employee-Assigned Assets"]`;

const ASSET_WORKFLOW = `flowchart LR
  REG["1. Asset Registration\\n(Auto ICT-CAT-YYYY-NNNN)"] --> VER["2. Available Inventory"]
  VER --> ASN["3. Assignment\\n(Employee / Room + FOR UPDATE Lock)"]
  ASN --> ACK["4. Handover Acknowledgement"]
  ACK --> USE["5. In Use / Operations"]
  USE --> MNT["6. Maintenance\\n(Preventive / Corrective)"]
  MNT --> VER
  USE --> TRF["7. Transfer Request\\n(Approval Workflow)"]
  TRF --> ASN
  USE --> RET["8. Retired / Disposed\\n(Immutable History)"]`;

const TICKET_WORKFLOW = `stateDiagram-v2
  [*] --> SUBMITTED: Employee submits request
  SUBMITTED --> UNDER_REVIEW: ICT Admin reviews
  SUBMITTED --> ASSIGNED: Direct technician assignment
  UNDER_REVIEW --> ASSIGNED: Assign technician
  ASSIGNED --> ACCEPTED: Technician accepts
  ACCEPTED --> IN_PROGRESS: Work starts (1st response SLA)
  IN_PROGRESS --> ON_HOLD: Approved pause
  ON_HOLD --> IN_PROGRESS: Work resumed
  IN_PROGRESS --> RESOLVED: Mandatory resolution notes
  RESOLVED --> EMPLOYEE_CONFIRMATION: Notify requester
  EMPLOYEE_CONFIRMATION --> CLOSED: Requester confirms & rates
  EMPLOYEE_CONFIRMATION --> REOPENED: Issue persists (reason required)
  CLOSED --> REOPENED: Reopen request
  REOPENED --> ASSIGNED: Reassign to queue`;

const ARCHITECTURE_DIAGRAM = `flowchart TB
  USR["User Browser (Desktop / Mobile · EN / BN)"] --> NEXT["Next.js App Router Frontend"]
  NEXT --> AUTH["Auth & Session Gate (HTTP-only Cookie + Proxy)"]
  AUTH --> RBAC["Centralised RBAC & Scope Policies (lib/permissions.ts)"]
  RBAC --> API["Route Handlers (/api/*) & Server Actions"]
  API --> VAL["Zod Schema Validation & State Machines"]
  VAL --> BIZ["Services & Transactions (SLA, IDs, Workflows)"]
  BIZ --> PRISMA["Prisma ORM"]
  PRISMA --> PG[("PostgreSQL 17 Database")]
  BIZ --> STORE["Local / Pluggable File Storage (Magic-Byte Checked)"]
  BIZ --> NOTIF["Notification Service (In-App + Optional SMTP)"]
  BIZ --> AUDIT["Append-Only Audit Trail"]
  BIZ --> REP["Reporting & Formula-Safe Exports (CSV / Excel)"]`;

const DFD_LEVEL_0 = `flowchart LR
  EMP["Employee / Wing Coordinator"] -->|Service Requisition & Handover Ack| SYS(("ICT-AMS\\nCore System"))
  SYS -->|Ticket Number, Status & Notifications| EMP
  ICT["ICT Admin / Technician"] -->|Asset Intake, Transfers, Ticket Resolution| SYS
  SYS -->|Assigned Queue, Asset Register & SLA Alerts| ICT
  MGT["Management / Auditor"] -->|Filter Criteria| SYS
  SYS -->|Operational Dashboards, Reports & Audit Logs| MGT`;

const DFD_LEVEL_1 = `flowchart TD
  EMP["Employee"] -->|1. Submit Request| P1["1.0 Service Desk"]
  P1 -->|Generate ID + SLA| D1[("service_tickets")]
  P1 -->|Notify| D3[("notifications")]
  ICT["ICT Admin"] -->|2. Manage Inventory| P2["2.0 Asset Lifecycle"]
  P2 -->|Update Custody| D2[("assets & asset_assignments")]
  TECH["Technician"] -->|3. Resolve & Maintain| P3["3.0 Maintenance & SLA"]
  P3 -->|Record Repair| D4[("asset_maintenance")]
  P1 & P2 & P3 -->|Append Event| D5[("audit_logs")]
  MGT["Management"] -->|4. Query & Export| P4["4.0 Analytics & Reports"]
  D1 & D2 & D4 & D5 --> P4`;

const DFD_ASSIGN = `flowchart LR
  ADM["ICT Administrator"] -->|Select Asset + Employee/Room| LOCK["Acquire PostgreSQL Row Lock (FOR UPDATE)"]
  LOCK --> CHK{"Asset Status\\nEligible?"}
  CHK -->|Under Maintenance / Retired / Disposed| ERR["Reject Assignment"]
  CHK -->|Available / Assigned| END["Close Previous Assignment (isCurrent=false)"]
  END --> NEW["Insert New AssetAssignment + Update Asset"]
  NEW --> AUD["Write AuditLog + Notify Employee"]`;

const DFD_REQ = `flowchart LR
  EMP["Authenticated Employee"] -->|Title, Category, Priority, Asset?| VAL["Zod Validation + Profile Enrichment"]
  VAL --> SEQ["Atomic Sequence (ICT-REQ-YYYY-NNNNN)"]
  SEQ --> SLA["Compute Working-Hour SLA Deadlines (Asia/Dhaka)"]
  SLA --> DB[("Insert ServiceTicket + StatusHistory + AuditLog")]
  DB --> NOTIFY["Notify ICT Assigners"]`;

const DFD_RES = `flowchart LR
  TECH["Assigned Technician"] -->|Resolution Notes >= 10 chars| RES["Transition IN_PROGRESS -> RESOLVED"]
  RES --> N1["Notify Requester (In-App + Email)"]
  N1 --> CHOICE{"Requester\\nConfirms?"}
  CHOICE -->|Yes + Rating| CLS["Transition -> CLOSED"]
  CHOICE -->|No + Reopen Reason| REO["Transition -> REOPENED (reopenedCount++)"]`;

type SchemaModel = {
  name: string;
  tableName: string;
  fieldCount: number;
  relations: string[];
};

type RoleMatrixData = {
  roles: { key: string; name: string; description: string; permissionKeys: string[] }[];
  groups: { module: string; label: string; permissions: { key: string; name: string }[] }[];
};

function SectionHeading({
  sectionId,
  title,
  description,
}: {
  sectionId: string;
  title: string;
  description?: React.ReactNode;
}) {
  return (
    <div className="relative border-b border-border pb-4 after:absolute after:-bottom-px after:left-0 after:h-px after:w-10 after:bg-primary">
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 text-[1.42rem] leading-tight font-semibold tracking-tight text-foreground sm:text-[1.7rem]">{title}</h2>
        <a
          href={`#${sectionId}`}
          aria-label={`Link to ${title}`}
          className="grid size-8 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-accent hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Link2 className="size-4" aria-hidden="true" />
        </a>
      </div>
      {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{description}</p> : null}
    </div>
  );
}

const METHOD_BADGE: Record<ApiDocEntry["method"], string> = {
  GET: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300",
  POST: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300",
  PATCH: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300",
};

export function DocsPortal({
  erdMermaid,
  schemaModels,
  roleMatrix,
  endpoints,
}: {
  erdMermaid: string;
  schemaModels: SchemaModel[];
  roleMatrix: RoleMatrixData;
  endpoints: ApiDocEntry[];
}) {
  const [dfdTab, setDfdTab] = useState<"l0" | "l1" | "assign" | "req" | "res">("l0");
  const [schemaQuery, setSchemaQuery] = useState("");
  const [permModule, setPermModule] = useState<string>("all");
  const [permQuery, setPermQuery] = useState("");
  const [apiMethod, setApiMethod] = useState<"ALL" | ApiDocEntry["method"]>("ALL");
  const [apiQuery, setApiQuery] = useState("");

  const dfdMap = {
    l0: { title: "Level 0 Context Diagram", chart: DFD_LEVEL_0 },
    l1: { title: "Level 1 Data Flow Diagram", chart: DFD_LEVEL_1 },
    assign: { title: "Asset Assignment Data Flow", chart: DFD_ASSIGN },
    req: { title: "Service Requisition Data Flow", chart: DFD_REQ },
    res: { title: "Ticket Resolution & Confirmation Data Flow", chart: DFD_RES },
  } as const;

  const filteredModels = useMemo(() => {
    const q = schemaQuery.trim().toLowerCase();
    if (!q) return schemaModels;
    return schemaModels.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.tableName.toLowerCase().includes(q) ||
        m.relations.some((r) => r.toLowerCase().includes(q)),
    );
  }, [schemaModels, schemaQuery]);

  const filteredGroups = useMemo(() => {
    const q = permQuery.trim().toLowerCase();
    return roleMatrix.groups
      .filter((g) => permModule === "all" || g.module === permModule)
      .map((g) => ({
        ...g,
        permissions: q
          ? g.permissions.filter((p) => p.name.toLowerCase().includes(q) || p.key.toLowerCase().includes(q))
          : g.permissions,
      }))
      .filter((g) => g.permissions.length > 0);
  }, [roleMatrix.groups, permModule, permQuery]);

  const filteredEndpoints = useMemo(() => {
    const q = apiQuery.trim().toLowerCase();
    return endpoints.filter((ep) => {
      if (apiMethod !== "ALL" && ep.method !== apiMethod) return false;
      if (!q) return true;
      return (
        ep.path.toLowerCase().includes(q) ||
        ep.summary.toLowerCase().includes(q) ||
        ep.permission.toLowerCase().includes(q)
      );
    });
  }, [endpoints, apiMethod, apiQuery]);

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* A. Overview */}
      <section id="overview" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="overview"
          title="System overview"
          description="ICT-AMS replaces fragmented spreadsheets and informal telephone support calls with a centralised, transaction-safe platform across seven configurable administrative wings."
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              href: "#asset-workflow",
              icon: Boxes,
              title: "Inventory & Custody",
              text: "Tracks every ICT device from acquisition through room/employee handover, maintenance, approval transfers and retirement.",
            },
            {
              href: "#ticket-workflow",
              icon: TicketCheck,
              title: "Service Requisition Desk",
              text: "Automates ticket numbering, Asia/Dhaka working-hour SLA targets, technician assignment, mandatory resolution notes and confirmation.",
            },
            {
              href: "#rbac",
              icon: ShieldCheck,
              title: "Governance & Audit",
              text: "Enforces deny-by-default server RBAC, wing-level isolation, immutable audit trails and formula-safe CSV/Excel exports.",
            },
          ].map(({ href, icon: Icon, title, text }) => (
            <a key={href} href={href} className="group min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-sm transition-[border-color,box-shadow,translate] hover:border-primary/45 hover:shadow-md motion-safe:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:p-5">
              <span className="flex items-center justify-between gap-2">
                <span className="grid size-9 place-items-center rounded-lg bg-accent text-primary">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-muted group-hover:text-primary" aria-hidden="true" />
              </span>
              <h3 className="mt-3 font-semibold text-foreground">{title}</h3>
              <p className="mt-1.5 text-sm leading-5 text-muted">{text}</p>
            </a>
          ))}
        </div>
      </section>

      {/* B. Organisational Structure */}
      <section id="organisation" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="organisation"
          title="Organisational structure"
          description="Seven configurable administrative wings (expandable without code changes), each containing departments, physical rooms, employee profiles and assigned ICT assets."
        />
        <MermaidViewer chart={ORG_DIAGRAM} title="Organisational Hierarchy" height={320} />
      </section>

      {/* C. Asset Management Workflow */}
      <section id="asset-workflow" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="asset-workflow"
          title="Asset management workflow"
          description="Equipment transitions through validated lifecycle states. Historical assignment and transfer records are preserved permanently; each handover closes the previous active custody row inside a transaction."
        />
        <MermaidViewer chart={ASSET_WORKFLOW} title="Asset Lifecycle Flowchart" height={320} />
      </section>

      {/* D. Service Requisition Workflow */}
      <section id="ticket-workflow" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="ticket-workflow"
          title="Service requisition workflow"
          description="Ticket transitions follow a strict server-enforced state machine. Technicians cannot resolve or close a ticket without resolution details, and employees can reopen unresolved tickets with a mandatory reason."
        />
        <MermaidViewer chart={TICKET_WORKFLOW} title="Ticket State Machine" height={420} />
      </section>

      {/* E. System Architecture */}
      <section id="architecture" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="architecture"
          title="System architecture diagram"
          description="Modular Next.js App Router full-stack application backed by PostgreSQL, Prisma ORM, magic-byte checked storage, notification delivery, and an append-only audit log."
        />
        <MermaidViewer chart={ARCHITECTURE_DIAGRAM} title="Layered Enterprise Architecture" height={440} />
      </section>

      {/* F. Database ERD */}
      <section id="erd" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="erd"
          title="Database Entity Relationship Diagram (ERD)"
          description={`Generated directly from prisma/schema.prisma (${schemaModels.length} normalised PostgreSQL tables).`}
        />
        <MermaidViewer chart={erdMermaid} title={`Prisma Schema ERD (${schemaModels.length} Models)`} height={520} />

        <div className="space-y-2">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={schemaQuery}
              onChange={(e) => setSchemaQuery(e.target.value)}
              placeholder="Filter models or tables…"
              aria-label="Filter models or tables"
              className="h-8 pl-8 text-xs"
            />
          </div>
          <div className="max-h-[420px] overflow-auto rounded-xl border border-border bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-border bg-surface-muted text-[11px] font-semibold text-muted">
                <tr>
                  <th className="px-3.5 py-2.5">Model</th>
                  <th className="px-3.5 py-2.5">PostgreSQL Table</th>
                  <th className="px-3.5 py-2.5">Fields</th>
                  <th className="px-3.5 py-2.5">Foreign Relations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredModels.map((m) => (
                  <tr key={m.name} className="hover:bg-surface-muted/50">
                    <td className="px-3.5 py-2 font-mono font-medium text-foreground">{m.name}</td>
                    <td className="px-3.5 py-2 font-mono text-muted">{m.tableName}</td>
                    <td className="px-3.5 py-2 tabular text-muted">{m.fieldCount}</td>
                    <td className="px-3.5 py-2 text-muted">{m.relations.join(", ") || "—"}</td>
                  </tr>
                ))}
                {filteredModels.length === 0 ? (
                  <tr><td colSpan={4} className="p-5 text-center text-muted">No models match your filter.</td></tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* G. Data Flow Diagrams */}
      <section id="dfd" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="dfd"
          title="Data flow diagrams"
          description="Interactive context, level-1, custody assignment, requisition intake, and ticket resolution flows."
        />
        <div className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface-muted/60 p-1.5">
          {(Object.keys(dfdMap) as (keyof typeof dfdMap)[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setDfdTab(key)}
              aria-pressed={dfdTab === key}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                dfdTab === key
                  ? "bg-[#0b101b] text-white shadow-xs dark:bg-primary"
                  : "text-muted hover:bg-surface hover:text-foreground",
              )}
            >
              {dfdMap[key].title}
            </button>
          ))}
        </div>
        <MermaidViewer chart={dfdMap[dfdTab].chart} title={dfdMap[dfdTab].title} height={360} />
      </section>

      {/* H. Role & Permission Matrix */}
      <section id="rbac" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="rbac"
          title="Role & permission matrix"
          description="Rendered live from the centralised permission catalogue in src/lib/permissions.ts."
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPermModule("all")}
              aria-pressed={permModule === "all"}
              className={cn(
                "rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                permModule === "all"
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-surface text-muted hover:text-foreground",
              )}
            >
              All modules
            </button>
            {roleMatrix.groups.map((g) => (
              <button
                key={g.module}
                type="button"
                onClick={() => setPermModule(g.module)}
                aria-pressed={permModule === g.module}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                  permModule === g.module
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-muted hover:text-foreground",
                )}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={permQuery}
              onChange={(e) => setPermQuery(e.target.value)}
              placeholder="Filter permission…"
              aria-label="Filter permissions"
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-[11.5px]">
            <thead className="border-b border-border bg-surface-muted text-[11px] font-semibold text-muted">
              <tr>
                <th className="px-3.5 py-2.5">Permission</th>
                {roleMatrix.roles.map((r) => (
                  <th key={r.key} className="px-2.5 py-2.5 text-center">{r.name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredGroups.flatMap((group) =>
                group.permissions.map((perm) => (
                  <tr key={perm.key} className="hover:bg-surface-muted/50">
                    <td className="px-3.5 py-2">
                      <span className="font-medium text-foreground">{perm.name}</span>
                      <span className="ml-1.5 font-mono text-[10px] text-muted">({perm.key})</span>
                    </td>
                    {roleMatrix.roles.map((r) => {
                      const has = r.permissionKeys.includes(perm.key);
                      return (
                        <td key={r.key} className="px-2.5 py-2 text-center">
                          {has ? (
                            <Check className="mx-auto size-3.5 text-success" />
                          ) : (
                            <Minus className="mx-auto size-3 text-border-strong" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                )),
              )}
              {filteredGroups.length === 0 ? (
                <tr><td colSpan={roleMatrix.roles.length + 1} className="p-5 text-center text-muted">No permissions match your filter.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {/* I. Security Architecture */}
      <section id="security" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="security"
          title="Security architecture"
          description="Defense-in-depth controls aligned with OWASP Top 10 guidance and verified with automated integration tests."
        />
        <div className="grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          {[
            {
              title: "Authentication & session security",
              text: "Passwords hashed with Node crypto.scrypt and verified via timingSafeEqual; opaque 256-bit tokens stored SHA-256 hashed in HttpOnly SameSite=Lax cookies with immediate revocation on logout or deactivation.",
            },
            {
              title: "Brute-force & rate limiting",
              text: "Login and password-reset flows enforce IP and per-account rate limits, 5-attempt account lockouts (15 min), and single-use expiring reset tokens.",
            },
            {
              title: "Authorisation & IDOR defence",
              text: "Every server action, page and API route enforces centralised permissions and row-level scopes (assetScopeWhere, ticketScopeWhere, employeeScopeWhere) for wing, own and assigned isolation.",
            },
            {
              title: "Input, upload & export protection",
              text: "Strict Zod schemas, parameterised Prisma queries, magic-byte file verification, random 40-hex storage keys, CSP/X-Frame-Options/nosniff headers, and CSV formula-injection neutralization.",
            },
          ].map((s) => (
            <div key={s.title} className="border-b border-border p-5 last:border-b-0 sm:[&:nth-child(3)]:border-b-0">
              <p className="text-[13.5px] font-semibold text-foreground">{s.title}</p>
              <p className="mt-1.5 text-xs leading-5 text-muted">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* J. API Documentation */}
      <section id="api" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="api"
          title="API documentation"
          description={<>Responses use a consistent JSON envelope <code className="font-mono text-xs">{`{ success, data, meta | error }`}</code>.</>}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "GET", "POST", "PATCH"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setApiMethod(m)}
                aria-pressed={apiMethod === m}
                className={cn(
                  "rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors",
                  apiMethod === m
                    ? "border-[#0b101b] bg-[#0b101b] text-white dark:border-primary dark:bg-primary"
                    : "border-border bg-surface text-muted hover:text-foreground",
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={apiQuery}
              onChange={(e) => setApiQuery(e.target.value)}
              placeholder="Search endpoints…"
              aria-label="Search endpoints"
              className="h-8 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {filteredEndpoints.length === 0 ? (
            <p role="status" className="rounded-xl border border-border bg-surface p-5 text-center text-sm text-muted">
              No endpoints match your filters.
            </p>
          ) : filteredEndpoints.map((ep) => (
            <div key={`${ep.method}-${ep.path}`} className="overflow-hidden rounded-xl border border-border bg-surface">
              <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-muted/40 px-4 py-2.5">
                <span className={cn("rounded border px-2 py-0.5 font-mono text-[10.5px] font-semibold", METHOD_BADGE[ep.method])}>
                  {ep.method}
                </span>
                <code className="min-w-0 font-mono text-[12.5px] font-semibold break-all text-foreground">{ep.path}</code>
                <span className="max-w-full rounded border border-border bg-surface px-2 py-0.5 font-mono text-[10px] break-words text-muted sm:ml-auto">
                  {ep.auth} · {ep.permission}
                </span>
              </div>
              <div className="space-y-2 px-4 py-3 text-xs">
                <p className="text-muted">{ep.summary}</p>
                {ep.requestSchema ? (
                  <p className="font-mono text-[11px] text-foreground/80">
                    <span className="text-muted">Input:</span> {ep.requestSchema}
                  </p>
                ) : null}
                <pre className="overflow-x-auto rounded-lg bg-[#0b101b] px-3 py-2 font-mono text-[10.5px] text-emerald-300">
                  {ep.responseExample}
                </pre>
                <p className="font-mono text-[10.5px] text-muted">Errors: {ep.errors.join(", ")}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* K. Deployment Architecture */}
      <section id="deployment" className="scroll-mt-32 space-y-5 lg:scroll-mt-23">
        <SectionHeading
          sectionId="deployment"
          title="Deployment & operations"
          description="Containerised PostgreSQL + Next.js runtime with reproducible Prisma migrations and isolated upload storage."
        />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-border bg-[#0b101b] p-4 text-white">
            <p className="font-mono text-[10.5px] uppercase tracking-wider text-[#8ea2ff]">Production Boot &amp; Migration Commands</p>
            <pre className="mt-2.5 overflow-x-auto font-mono text-[11px] leading-6 text-white/85">{`npm run db:deploy
npm run db:bootstrap  # Fresh database only
npm run build
npm run start`}</pre>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4 text-xs leading-6 text-muted space-y-2">
            <p><strong className="text-foreground">Environment variables:</strong> Configure <code className="font-mono">DATABASE_URL</code>, <code className="font-mono">APP_URL</code>, <code className="font-mono">SESSION_COOKIE_NAME</code>, <code className="font-mono">STORAGE_LOCAL_DIR</code>, and optional <code className="font-mono">SMTP_*</code> (see <code className="font-mono">.env.example</code>).</p>
            <p><strong className="text-foreground">First administrator.</strong> Set the <code className="font-mono">BOOTSTRAP_*</code> variables before running bootstrap on a fresh database. Docker Compose runs migrations on startup.</p>
            <p><strong className="text-foreground">Backup verification:</strong> Pair daily encrypted <code className="font-mono">pg_dump</code> snapshots with volume backups of <code className="font-mono">STORAGE_LOCAL_DIR</code> and test restores periodically.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
