"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Boxes,
  Check,
  Lock,
  Plus,
  ShieldCheck,
  Terminal,
  TicketCheck,
  X,
} from "lucide-react";
import type { RoleKey } from "@prisma/client";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* 1. Hero Interactive Console (strictly illustrative non-PII preview data)   */
/* -------------------------------------------------------------------------- */

const WINGS_SAMPLE = [
  {
    code: "W01",
    label: "Wing 01",
    rows: [
      { id: "ICT-LAP-2026-0042", device: "Enterprise Workstation", room: "Room 104", state: "ASSIGNED", ack: "Acknowledged" },
      { id: "ICT-PRN-2026-0019", device: "Duplex Network Printer", room: "Room 102", state: "IN_USE", ack: "Room custody" },
      { id: "ICT-UPS-2026-0008", device: "Online UPS 3kVA", room: "Server Bay", state: "AVAILABLE", ack: "Verified" },
    ],
  },
  {
    code: "W02",
    label: "Wing 02",
    rows: [
      { id: "ICT-CPU-2026-0114", device: "Tower Desktop Unit", room: "Room 208", state: "ASSIGNED", ack: "Acknowledged" },
      { id: "ICT-SWT-2026-0005", device: "Managed PoE Switch", room: "IDF Rack 2", state: "IN_USE", ack: "Verified" },
      { id: "ICT-SCN-2026-0031", device: "High-Speed Document Scanner", room: "Room 201", state: "UNDER_MAINTENANCE", ack: "Locked" },
    ],
  },
  {
    code: "W03",
    label: "Wing 03",
    rows: [
      { id: "ICT-PRJ-2026-0011", device: "Laser Conference Projector", room: "Hall B", state: "IN_USE", ack: "Room custody" },
      { id: "ICT-LAP-2026-0087", device: "Mobile Field Laptop", room: "Room 312", state: "ASSIGNED", ack: "Pending ack" },
      { id: "ICT-RTR-2026-0004", device: "Edge Gateway Router", room: "Core Room", state: "IN_USE", ack: "Verified" },
    ],
  },
] as const;

const SLA_QUEUE_SAMPLE = [
  {
    ticket: "ICT-REQ-2026-00184",
    title: "Core uplink packet loss on Floor 2 switch",
    wing: "Wing 02",
    priority: "CRITICAL",
    status: "IN_PROGRESS",
    slaRemaining: "2h 15m left (4h target)",
    progress: 44,
  },
  {
    ticket: "ICT-REQ-2026-00185",
    title: "Duplex unit paper-feed roller calibration",
    wing: "Wing 01",
    priority: "HIGH",
    status: "ACCEPTED",
    slaRemaining: "6h 10m left (8h target)",
    progress: 23,
  },
  {
    ticket: "ICT-REQ-2026-00181",
    title: "Workstation OS imaging & domain enrolment",
    wing: "Wing 04",
    priority: "NORMAL",
    status: "EMPLOYEE_CONFIRMATION",
    slaRemaining: "Resolved within SLA",
    progress: 100,
  },
] as const;

const AUDIT_STREAM_SAMPLE = [
  {
    ts: "10:42:18 UTC",
    action: "ASSET_ASSIGNED",
    entity: "ICT-LAP-2026-0042",
    detail: "Row locked via FOR UPDATE · previous custody closed cleanly",
  },
  {
    ts: "10:39:04 UTC",
    action: "TICKET_RESOLVED",
    entity: "ICT-REQ-2026-00181",
    detail: "Mandatory resolution notes verified · requester notified",
  },
  {
    ts: "10:31:50 UTC",
    action: "TRANSFER_APPROVED",
    entity: "ICT-PRN-2026-0019",
    detail: "Wing 01 -> Wing 03 handover completed in single transaction",
  },
] as const;

export function HeroInteractiveConsole() {
  const [tab, setTab] = useState<"custody" | "sla" | "audit">("custody");
  const [wingIdx, setWingIdx] = useState(0);

  return (
    <div className="overflow-hidden rounded-xl border border-white/12 bg-[#0d1320] shadow-[0_24px_80px_rgba(0,0,0,0.55)]">
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0a0f1a] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
          </div>
          <span className="font-mono text-[11px] text-white/45">ict-ams.internal / operations-console</span>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-md border border-white/10 bg-white/[0.03] p-0.5">
          {[
            { id: "custody", label: "Asset Custody", icon: Boxes },
            { id: "sla", label: "Service Desk & SLA", icon: TicketCheck },
            { id: "audit", label: "Audit Stream", icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                  active ? "text-white" : "text-white/55 hover:text-white",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="hero-console-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded bg-[#3450d3]"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon className="relative z-10 size-3" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden font-mono text-[10px] uppercase tracking-wider text-white/35 sm:inline">
          Illustrative preview
        </span>
      </div>

      {/* Console Stage */}
      <div className="min-h-[270px] p-4 sm:p-5">
        <AnimatePresence mode="wait">
          {tab === "custody" ? (
            <motion.div
              key="custody"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {WINGS_SAMPLE.map((w, idx) => (
                    <button
                      key={w.code}
                      type="button"
                      onClick={() => setWingIdx(idx)}
                      className={cn(
                        "rounded border px-2.5 py-1 font-mono text-[11px] transition-colors",
                        wingIdx === idx
                          ? "border-[#5d77f5]/60 bg-[#3450d3]/25 text-white"
                          : "border-white/10 bg-white/[0.02] text-white/55 hover:text-white",
                      )}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-white/40">
                  SELECT ... FOR UPDATE custody lock active
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-white/10 bg-white/[0.02]">
                <div className="min-w-[320px]">
                <div className="grid grid-cols-[150px_1fr_100px_130px] gap-2 border-b border-white/10 px-3.5 py-2 font-mono text-[10px] uppercase tracking-wider text-white/40 max-sm:grid-cols-[135px_1fr_95px]">
                  <span>Asset Tag</span>
                  <span>Equipment</span>
                  <span className="hidden sm:block">Location</span>
                  <span className="text-right">Lifecycle State</span>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {WINGS_SAMPLE[wingIdx].rows.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-[150px_1fr_100px_130px] items-center gap-2 px-3.5 py-2.5 text-[12px] max-sm:grid-cols-[135px_1fr_95px]"
                    >
                      <span className="font-mono text-[11.5px] font-medium text-[#9db0ff]">{row.id}</span>
                      <span className="truncate text-white/85">
                        {row.device}
                        <span className="ml-2 font-mono text-[10px] text-white/40">· {row.ack}</span>
                      </span>
                      <span className="hidden text-white/55 sm:block">{row.room}</span>
                      <span className="text-right">
                        <span
                          className={cn(
                            "inline-block rounded border px-1.5 py-0.5 font-mono text-[10px]",
                            row.state === "UNDER_MAINTENANCE"
                              ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                              : row.state === "AVAILABLE"
                                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                                : "border-white/15 bg-white/5 text-white/80",
                          )}
                        >
                          {row.state}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
                </div>
              </div>
            </motion.div>
          ) : tab === "sla" ? (
            <motion.div
              key="sla"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="space-y-2.5"
            >
              {SLA_QUEUE_SAMPLE.map((item) => (
                <div
                  key={item.ticket}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-4 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11.5px] font-medium text-[#9db0ff]">{item.ticket}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[9.5px] font-semibold",
                          item.priority === "CRITICAL"
                            ? "bg-rose-500/20 text-rose-300"
                            : item.priority === "HIGH"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-white/10 text-white/75",
                        )}
                      >
                        {item.priority}
                      </span>
                      <span className="font-mono text-[10.5px] text-white/45">{item.wing}</span>
                    </div>
                    <p className="mt-1 truncate text-[12.5px] text-white/90">{item.title}</p>
                  </div>
                  <div className="w-full shrink-0 sm:w-48">
                    <div className="flex items-center justify-between font-mono text-[10px] text-white/55">
                      <span>{item.status}</span>
                      <span>{item.slaRemaining}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          item.progress === 100 ? "bg-emerald-400" : item.priority === "CRITICAL" ? "bg-rose-400" : "bg-[#5d77f5]",
                        )}
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="audit"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="space-y-2"
            >
              {AUDIT_STREAM_SAMPLE.map((ev) => (
                <div
                  key={`${ev.ts}-${ev.entity}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.025] px-4 py-3 font-mono text-[11.5px]"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-white/40">{ev.ts}</span>
                    <span className="rounded border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] text-emerald-300">
                      {ev.action}
                    </span>
                    <span className="text-[#9db0ff]">{ev.entity}</span>
                  </div>
                  <span className="font-sans text-xs text-white/65">{ev.detail}</span>
                </div>
              ))}
              <p className="pt-1 font-mono text-[10.5px] text-white/40">
                Append-only log · zero edit/delete endpoints exposed · PII-scrubbed payloads
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Interactive 5-Stage Operational Workflow Stepper                          */
/* -------------------------------------------------------------------------- */

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Online Requisition & Auto-Placement",
    summary: "Employees submit issues in seconds — wing, department, room and assigned equipment auto-populate from their profile.",
    actor: "Employee / Wing Coordinator",
    transition: "NEW -> SUBMITTED",
    rule: "Zod validation + assetScopeWhere verification",
    payload: '{ "ticketNumber": "ICT-REQ-2026-00184", "priority": "HIGH", "status": "SUBMITTED" }',
  },
  {
    num: "02",
    title: "Atomic Sequence & Working-Hour SLA",
    summary: "PostgreSQL sequence rows guarantee zero duplicate ticket IDs under load while calculating Asia/Dhaka Sun–Thu SLA targets.",
    actor: "Transactional Engine",
    transition: "Sequence Upsert -> SLA Deadlines",
    rule: "Skips Fri/Sat weekends & configured institutional holidays",
    payload: '{ "slaResponseDueAt": "09:15 +06", "slaResolutionDueAt": "13:00 +06", "holdMinutes": 0 }',
  },
  {
    num: "03",
    title: "ICT Triage & Technician Dispatch",
    summary: "ICT administrators assign or reassign engineers, set target dates, and track live queue workload across all seven wings.",
    actor: "ICT Administrator",
    transition: "SUBMITTED -> ASSIGNED -> ACCEPTED",
    rule: "ticket.assign permission + internal ICT notes isolated",
    payload: '{ "assignedTo": "Support Engineer", "internalNoteVisibleToRequester": false }',
  },
  {
    num: "04",
    title: "Mandatory Resolution & Maintenance Link",
    summary: "Technicians log diagnostics, parts replaced, downtime hours, and resolution notes before a ticket can leave In Progress.",
    actor: "ICT Technician",
    transition: "IN_PROGRESS -> RESOLVED",
    rule: "Rejects resolutionNotes < 10 chars; blocks silent closure",
    payload: '{ "status": "RESOLVED", "resolutionNotes": "Replaced DisplayPort cable & verified." }',
  },
  {
    num: "05",
    title: "Requester Confirmation or Reopening",
    summary: "The employee verifies the fix and rates service quality to close, or reopens the ticket with a reason if symptoms persist.",
    actor: "Original Requester",
    transition: "EMPLOYEE_CONFIRMATION -> CLOSED | REOPENED",
    rule: "Reopen increments reopenedCount & recalculates SLA",
    payload: '{ "status": "CLOSED", "satisfactionRating": 5, "auditEvent": "TICKET_CLOSED" }',
  },
] as const;

export function WorkflowStepper() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = WORKFLOW_STEPS[activeIdx];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-start">
      <div className="min-w-0 divide-y divide-border border-y border-border">
        {WORKFLOW_STEPS.map((step, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={cn(
                "relative flex w-full items-start gap-4 px-4 py-4 text-left transition-colors",
                active ? "bg-surface" : "bg-transparent hover:bg-surface/60",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="workflow-step-bar"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-y-0 left-0 w-0.5 bg-primary"
                  aria-hidden="true"
                />
              ) : null}
              <span
                className={cn(
                  "mt-0.5 font-mono text-xs font-semibold tabular",
                  active ? "text-primary" : "text-muted",
                )}
              >
                {step.num}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("text-[13.5px] font-semibold", active ? "text-foreground" : "text-foreground/75")}>
                  {step.title}
                </p>
                {active ? (
                  <p className="mt-1 text-xs leading-5 text-muted">{step.summary}</p>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-[#0b101b] text-white shadow-sm">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="inline-flex items-center gap-2 font-mono text-[11px] text-white/60">
            <Terminal className="size-3.5 text-[#8ea2ff]" />
            STAGE {current.num} · STATE INSPECTOR
          </span>
          <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-white/75">
            {current.actor}
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current.num}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="space-y-4 p-5"
          >
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">State Transition</p>
              <p className="mt-1 font-mono text-[13px] font-medium text-[#9db0ff]">{current.transition}</p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">Enforced Server Rule</p>
              <p className="mt-1 text-[12.5px] leading-5 text-white/85">{current.rule}</p>
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">Audited Record Output</p>
              <pre className="mt-1.5 overflow-x-auto rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-[11px] leading-5 text-emerald-300">
                {current.payload}
              </pre>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Interactive 6-Role Access Explorer                                      */
/* -------------------------------------------------------------------------- */

export type PublicRoleInfo = {
  key: RoleKey;
  label: string;
  description: string;
  scopeTag: string;
  allowed: string[];
  denied: string[];
  permissionCount: number;
};

export function RoleAccessExplorer({ roles }: { roles: PublicRoleInfo[] }) {
  const [selectedKey, setSelectedKey] = useState<RoleKey>(roles[0]?.key ?? "ICT_ADMIN");
  const current = roles.find((r) => r.key === selectedKey) ?? roles[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
      <div className="min-w-0 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
        {roles.map((role) => {
          const active = role.key === selectedKey;
          return (
            <button
              key={role.key}
              type="button"
              onClick={() => setSelectedKey(role.key)}
              className={cn(
                "flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors",
                active ? "bg-accent/65" : "hover:bg-surface-muted/70",
              )}
            >
              <div className="min-w-0">
                <p className={cn("truncate text-[13px] font-semibold", active ? "text-primary" : "text-foreground")}>
                  {role.label}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-muted">{role.scopeTag}</p>
              </div>
              <span className="shrink-0 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted tabular">
                {role.permissionCount}
              </span>
            </button>
          );
        })}
      </div>

      {current ? (
        <AnimatePresence mode="wait">
          <motion.div
            key={current.key}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="min-w-0 rounded-xl border border-border bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                    {current.key}
                  </span>
                  <span className="rounded border border-border bg-surface-muted px-2 py-0.5 font-mono text-[10px] text-muted">
                    {current.scopeTag}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-semibold text-foreground">{current.label}</h3>
                <p className="mt-1 text-xs leading-5 text-muted">{current.description}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-muted px-2.5 py-1 font-mono text-[11px] text-foreground">
                <Lock className="size-3 text-primary" />
                {current.permissionCount} server permissions
              </div>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <p className="mb-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-success">
                  Authorised Capabilities
                </p>
                <ul className="space-y-2">
                  {current.allowed.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-foreground">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="mb-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-critical">
                  Explicitly Blocked
                </p>
                <ul className="space-y-2">
                  {current.denied.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-muted">
                      <X className="mt-0.5 size-3.5 shrink-0 text-critical" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Minimalist Hairline FAQ Accordion                                       */
/* -------------------------------------------------------------------------- */

export function FaqAccordion({ items }: { items: { q: string; a: string }[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="divide-y divide-border border-y border-border">
      {items.map((item, idx) => {
        const open = openIdx === idx;
        return (
          <div key={item.q}>
            <button
              type="button"
              onClick={() => setOpenIdx(open ? null : idx)}
              aria-expanded={open}
              className="flex w-full items-center justify-between gap-4 py-4 text-left"
            >
              <span className="text-[13.5px] font-semibold text-foreground">{item.q}</span>
              <Plus
                className={cn(
                  "size-4 shrink-0 text-muted transition-transform duration-200",
                  open && "rotate-45 text-primary",
                )}
              />
            </button>
            <AnimatePresence initial={false}>
              {open ? (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <p className="pb-4 pr-8 text-xs leading-6 text-muted">{item.a}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
