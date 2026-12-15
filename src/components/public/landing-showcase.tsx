"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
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
    summary: "Executive & Administration · 142 tracked units",
    rows: [
      {
        id: "ICT-LAP-2026-0042",
        device: "Enterprise Workstation",
        room: "Room 104",
        state: "ASSIGNED",
        ack: "Acknowledged",
        meta: "Handover signed · Warranty valid through Dec 2028 · Zero open incidents",
      },
      {
        id: "ICT-PRN-2026-0019",
        device: "Duplex Network Printer",
        room: "Room 102",
        state: "IN_USE",
        ack: "Room custody",
        meta: "Shared floor equipment · Preventive service completed 14 days ago",
      },
      {
        id: "ICT-UPS-2026-0008",
        device: "Online UPS 3kVA",
        room: "Server Bay",
        state: "AVAILABLE",
        ack: "Verified",
        meta: "Ready for immediate allocation · Battery load test 98% nominal",
      },
    ],
  },
  {
    code: "W02",
    label: "Wing 02",
    summary: "Operations & Registry · 118 tracked units",
    rows: [
      {
        id: "ICT-CPU-2026-0114",
        device: "Tower Desktop Unit",
        room: "Room 208",
        state: "ASSIGNED",
        ack: "Acknowledged",
        meta: "Custody locked via FOR UPDATE · Assigned to Wing 02 Analyst",
      },
      {
        id: "ICT-SWT-2026-0005",
        device: "Managed PoE Switch",
        room: "IDF Rack 2",
        state: "IN_USE",
        ack: "Verified",
        meta: "24-port gigabit distribution · Linked to Floor 2 core monitoring",
      },
      {
        id: "ICT-SCN-2026-0031",
        device: "High-Speed Document Scanner",
        room: "Room 201",
        state: "UNDER_MAINTENANCE",
        ack: "Locked",
        meta: "Reassignment disabled while maintenance ticket is active",
      },
    ],
  },
  {
    code: "W03",
    label: "Wing 03",
    summary: "Conference & Field Ops · 96 tracked units",
    rows: [
      {
        id: "ICT-PRJ-2026-0011",
        device: "Laser Conference Projector",
        room: "Hall B",
        state: "IN_USE",
        ack: "Room custody",
        meta: "Ceiling-mounted room asset · 1,240 lamp hours logged",
      },
      {
        id: "ICT-LAP-2026-0087",
        device: "Mobile Field Laptop",
        room: "Room 312",
        state: "ASSIGNED",
        ack: "Pending ack",
        meta: "Awaiting employee handover confirmation in portal",
      },
      {
        id: "ICT-RTR-2026-0004",
        device: "Edge Gateway Router",
        room: "Core Room",
        state: "IN_USE",
        ack: "Verified",
        meta: "Dual-WAN failover active · Firmware audited",
      },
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
    note: "Internal ICT diagnostic note attached · hidden from requester & auditor views",
  },
  {
    ticket: "ICT-REQ-2026-00185",
    title: "Duplex unit paper-feed roller calibration",
    wing: "Wing 01",
    priority: "HIGH",
    status: "ACCEPTED",
    slaRemaining: "6h 10m left (8h target)",
    progress: 23,
    note: "Assigned engineer accepted SLA clock · spare roller verified in stock",
  },
  {
    ticket: "ICT-REQ-2026-00181",
    title: "Workstation OS imaging & domain enrolment",
    wing: "Wing 04",
    priority: "NORMAL",
    status: "EMPLOYEE_CONFIRMATION",
    slaRemaining: "Resolved within SLA",
    progress: 100,
    note: "Resolution details recorded · awaiting requester 1–5★ confirmation",
  },
] as const;

const AUDIT_STREAM_SAMPLE = [
  {
    ts: "10:42:18 UTC",
    action: "ASSET_ASSIGNED",
    entity: "ICT-LAP-2026-0042",
    actor: "ICT Admin",
    detail: "Row locked via FOR UPDATE · previous custody closed cleanly",
  },
  {
    ts: "10:39:04 UTC",
    action: "TICKET_RESOLVED",
    entity: "ICT-REQ-2026-00181",
    actor: "Technician",
    detail: "Mandatory resolution notes verified · requester notified",
  },
  {
    ts: "10:31:50 UTC",
    action: "TRANSFER_APPROVED",
    entity: "ICT-PRN-2026-0019",
    actor: "ICT Admin",
    detail: "Wing 01 → Wing 03 handover completed in single transaction",
  },
] as const;

const CONSOLE_METRICS = {
  custody: [
    { label: "Custody Integrity", value: "FOR UPDATE", accent: "text-[#86efac]" },
    { label: "Active Wings", value: "07 Scoped", accent: "text-white" },
    { label: "Asset Tagging", value: "Atomic Seq", accent: "text-[#a5b4fc]" },
  ],
  sla: [
    { label: "Working Calendar", value: "Sun–Thu +06", accent: "text-[#86efac]" },
    { label: "Hold Clock", value: "Auto-Paused", accent: "text-white" },
    { label: "Internal Notes", value: "ICT-Isolated", accent: "text-[#a5b4fc]" },
  ],
  audit: [
    { label: "Ledger Mode", value: "Append-Only", accent: "text-[#86efac]" },
    { label: "Mutation Diffs", value: "Before / After", accent: "text-white" },
    { label: "Delete Endpoints", value: "0 Exposed", accent: "text-[#a5b4fc]" },
  ],
} as const;

export function HeroInteractiveConsole() {
  const [tab, setTab] = useState<"custody" | "sla" | "audit">("custody");
  const [wingIdx, setWingIdx] = useState(0);
  const [selectedAssetIdx, setSelectedAssetIdx] = useState(0);
  const [selectedTicketIdx, setSelectedTicketIdx] = useState(0);

  const activeWing = WINGS_SAMPLE[wingIdx];
  const inspectedAsset = activeWing.rows[selectedAssetIdx] ?? activeWing.rows[0];
  const inspectedTicket = SLA_QUEUE_SAMPLE[selectedTicketIdx] ?? SLA_QUEUE_SAMPLE[0];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.11] bg-[#090d18] shadow-[0_32px_100px_rgba(0,0,0,0.65)]">
      {/* Top specular highlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-white/30 to-transparent"
      />

      {/* Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#060912] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
          </div>
          <div className="hidden h-3.5 w-px bg-white/10 sm:block" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-white/50">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            ict-ams.internal / operations-console
          </span>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.03] p-0.5">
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
                  "relative inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11.5px] font-medium transition-colors",
                  active ? "text-white" : "text-white/55 hover:text-white",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="hero-console-tab"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-[#3450d3] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                    aria-hidden="true"
                  />
                ) : null}
                <Icon className="relative z-10 size-3.5" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/45 md:inline-block">
          Illustrative preview
        </span>
      </div>

      {/* Live Telemetry Bar */}
      <div className="grid grid-cols-3 divide-x divide-white/[0.07] border-b border-white/[0.07] bg-white/[0.015]">
        {CONSOLE_METRICS[tab].map((metric) => (
          <div key={metric.label} className="px-4 py-2.5 sm:px-5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">{metric.label}</p>
            <p className={cn("mt-0.5 font-mono text-xs font-semibold sm:text-[13px]", metric.accent)}>{metric.value}</p>
          </div>
        ))}
      </div>

      {/* Console Stage */}
      <div className="min-h-[300px] p-4 sm:p-6">
        {tab === "custody" ? (
          <motion.div
            key="custody"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="space-y-4"
          >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {WINGS_SAMPLE.map((w, idx) => (
                    <button
                      key={w.code}
                      type="button"
                      onClick={() => {
                        setWingIdx(idx);
                        setSelectedAssetIdx(0);
                      }}
                      className={cn(
                        "rounded-md border px-3 py-1 font-mono text-[11px] font-medium transition-all",
                        wingIdx === idx
                          ? "border-[#6382ff]/60 bg-[#3450d3]/25 text-white shadow-[0_0_16px_rgba(52,80,211,0.25)]"
                          : "border-white/10 bg-white/[0.02] text-white/55 hover:border-white/20 hover:text-white",
                      )}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-white/45">{activeWing.summary}</span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-white/[0.09] bg-white/[0.018]">
                <div className="min-w-[320px]">
                  <div className="grid grid-cols-[155px_1fr_105px_135px] gap-2 border-b border-white/[0.08] bg-white/[0.02] px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-white/40 max-sm:grid-cols-[135px_1fr_95px]">
                    <span>Asset Tag</span>
                    <span>Equipment</span>
                    <span className="hidden sm:block">Location</span>
                    <span className="text-right">Lifecycle State</span>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {activeWing.rows.map((row, rIdx) => {
                      const selected = rIdx === selectedAssetIdx;
                      return (
                        <button
                          key={row.id}
                          type="button"
                          onClick={() => setSelectedAssetIdx(rIdx)}
                          className={cn(
                            "grid w-full grid-cols-[155px_1fr_105px_135px] items-center gap-2 px-4 py-3 text-left text-[12.5px] transition-colors max-sm:grid-cols-[135px_1fr_95px]",
                            selected ? "bg-[#3450d3]/[0.14]" : "hover:bg-white/[0.03]",
                          )}
                        >
                          <span className="font-mono text-[11.5px] font-semibold text-[#a5b4fc]">{row.id}</span>
                          <span className="truncate text-white/90">
                            {row.device}
                            <span className="ml-2 font-mono text-[10px] text-white/45">· {row.ack}</span>
                          </span>
                          <span className="hidden text-white/60 sm:block">{row.room}</span>
                          <span className="text-right">
                            <span
                              className={cn(
                                "inline-block rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium",
                                row.state === "UNDER_MAINTENANCE"
                                  ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                                  : row.state === "AVAILABLE"
                                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                                    : "border-white/15 bg-white/[0.06] text-white/85",
                              )}
                            >
                              {row.state}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Selected Asset Inspector Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#060912]/80 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-white/80">
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-400" />
                  <span className="font-mono text-[11px] text-[#a5b4fc]">{inspectedAsset.id}</span>
                  <span className="text-white/40">—</span>
                  <span className="text-white/75">{inspectedAsset.meta}</span>
                </div>
                <span className="font-mono text-[10px] text-white/35">SELECT ... FOR UPDATE</span>
              </div>
          </motion.div>
        ) : tab === "sla" ? (
          <motion.div
            key="sla"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="space-y-3"
          >
              {SLA_QUEUE_SAMPLE.map((item, idx) => {
                const selected = idx === selectedTicketIdx;
                return (
                  <button
                    key={item.ticket}
                    type="button"
                    onClick={() => setSelectedTicketIdx(idx)}
                    className={cn(
                      "flex w-full flex-col justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all sm:flex-row sm:items-center",
                      selected
                        ? "border-[#6382ff]/45 bg-[#3450d3]/[0.12]"
                        : "border-white/[0.08] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.035]",
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11.5px] font-semibold text-[#a5b4fc]">{item.ticket}</span>
                        <span
                          className={cn(
                            "rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-semibold",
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
                      <p className="mt-1 truncate text-[13px] font-medium text-white/95">{item.title}</p>
                    </div>
                    <div className="w-full shrink-0 sm:w-72">
                      <div className="flex items-center justify-between gap-3 font-mono text-[10px] text-white/60">
                        <span className="truncate">{item.status}</span>
                        <span className="shrink-0 whitespace-nowrap text-white/75">{item.slaRemaining}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            item.progress === 100
                              ? "bg-emerald-400"
                              : item.priority === "CRITICAL"
                                ? "bg-rose-400"
                                : "bg-[#6382ff]",
                          )}
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#060912]/80 px-4 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-white/75">
                  <Clock className="size-3.5 shrink-0 text-[#86efac]" />
                  <span className="font-mono text-[11px] text-[#a5b4fc]">{inspectedTicket.ticket}</span>
                  <span className="text-white/40">—</span>
                  <span>{inspectedTicket.note}</span>
                </div>
                <span className="font-mono text-[10px] text-white/35">Asia/Dhaka SLA Engine</span>
              </div>
          </motion.div>
        ) : (
          <motion.div
            key="audit"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="space-y-2.5"
          >
              {AUDIT_STREAM_SAMPLE.map((ev) => (
                <div
                  key={`${ev.ts}-${ev.entity}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3.5 font-mono text-[11.5px]"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-white/40">{ev.ts}</span>
                    <span className="rounded-md border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      {ev.action}
                    </span>
                    <span className="text-[#a5b4fc]">{ev.entity}</span>
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-white/60">
                      {ev.actor}
                    </span>
                  </div>
                  <span className="font-sans text-xs text-white/70">{ev.detail}</span>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-1 font-mono text-[10.5px] text-white/45">
                <Activity className="size-3.5 text-emerald-400" />
                <span>Append-only security log · zero edit/delete routes · PII-scrubbed snapshots</span>
              </div>
          </motion.div>
        )}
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
    short: "Intake",
    title: "Online Requisition & Auto-Placement",
    summary: "Employees submit issues in seconds — wing, department, room and assigned equipment auto-populate from their profile.",
    actor: "Employee / Wing Coordinator",
    transition: "NEW → SUBMITTED",
    rule: "Zod validation + assetScopeWhere verification",
    payload: '{\n  "ticketNumber": "ICT-REQ-2026-00184",\n  "priority": "HIGH",\n  "status": "SUBMITTED"\n}',
  },
  {
    num: "02",
    short: "SLA Engine",
    title: "Atomic Sequence & Working-Hour SLA",
    summary: "PostgreSQL sequence rows guarantee zero duplicate ticket IDs under load while calculating Asia/Dhaka Sun–Thu SLA targets.",
    actor: "Transactional Engine",
    transition: "Sequence Upsert → SLA Deadlines",
    rule: "Skips Fri/Sat weekends & configured institutional holidays",
    payload: '{\n  "slaResponseDueAt": "09:15 +06",\n  "slaResolutionDueAt": "13:00 +06",\n  "holdMinutes": 0\n}',
  },
  {
    num: "03",
    short: "Dispatch",
    title: "ICT Triage & Technician Dispatch",
    summary: "ICT administrators assign or reassign engineers, set target dates, and track live queue workload across all seven wings.",
    actor: "ICT Administrator",
    transition: "SUBMITTED → ASSIGNED → ACCEPTED",
    rule: "ticket.assign permission + internal ICT notes isolated",
    payload: '{\n  "assignedTo": "Support Engineer",\n  "internalNoteVisibleToRequester": false\n}',
  },
  {
    num: "04",
    short: "Resolution",
    title: "Mandatory Resolution & Maintenance Link",
    summary: "Technicians log diagnostics, parts replaced, downtime hours, and resolution notes before a ticket can leave In Progress.",
    actor: "ICT Technician",
    transition: "IN_PROGRESS → RESOLVED",
    rule: "Rejects resolutionNotes < 10 chars; blocks silent closure",
    payload: '{\n  "status": "RESOLVED",\n  "resolutionNotes": "Replaced DisplayPort cable & verified."\n}',
  },
  {
    num: "05",
    short: "Sign-Off",
    title: "Requester Confirmation or Reopening",
    summary: "The employee verifies the fix and rates service quality to close, or reopens the ticket with a reason if symptoms persist.",
    actor: "Original Requester",
    transition: "EMPLOYEE_CONFIRMATION → CLOSED | REOPENED",
    rule: "Reopen increments reopenedCount & recalculates SLA",
    payload: '{\n  "status": "CLOSED",\n  "satisfactionRating": 5,\n  "auditEvent": "TICKET_CLOSED"\n}',
  },
] as const;

export function WorkflowStepper() {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = WORKFLOW_STEPS[activeIdx];

  return (
    <div className="space-y-6">
      {/* Horizontal Stage Progress Rail */}
      <div className="grid grid-cols-5 gap-2">
        {WORKFLOW_STEPS.map((step, idx) => {
          const active = idx === activeIdx;
          const completed = idx < activeIdx;
          return (
            <button
              key={step.num}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={cn(
                "group relative flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-all",
                active
                  ? "border-primary/40 bg-surface shadow-sm"
                  : "border-border/80 bg-surface/60 hover:border-border-strong hover:bg-surface",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "font-mono text-[11px] font-semibold tabular",
                    active ? "text-primary" : completed ? "text-success" : "text-muted",
                  )}
                >
                  {step.num}
                </span>
                <span
                  className={cn(
                    "h-1.5 w-8 rounded-full transition-colors max-sm:hidden",
                    active ? "bg-primary" : completed ? "bg-success/60" : "bg-border",
                  )}
                />
              </div>
              <span className={cn("truncate text-xs font-semibold", active ? "text-foreground" : "text-muted group-hover:text-foreground")}>
                {step.short}
              </span>
            </button>
          );
        })}
      </div>

      {/* Split Step List + Live State Machine Inspector */}
      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-stretch">
        <div className="min-w-0 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
          {WORKFLOW_STEPS.map((step, idx) => {
            const active = idx === activeIdx;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={cn(
                  "relative flex w-full items-start gap-4 px-5 py-4 text-left transition-colors",
                  active ? "bg-accent/35" : "bg-transparent hover:bg-surface-muted/70",
                )}
              >
                {active ? (
                  <motion.span
                    layoutId="workflow-step-bar"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-y-0 left-0 w-[3px] bg-primary"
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
                    <p className="mt-1.5 text-xs leading-5 text-muted">{step.summary}</p>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>

        <div className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#090d18] text-white shadow-lg">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-white/25 to-transparent"
          />
          <div>
            <div className="flex items-center justify-between border-b border-white/10 bg-[#060912] px-5 py-3.5">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] text-white/65">
                <Terminal className="size-3.5 text-[#a5b4fc]" />
                STAGE {current.num} · STATE INSPECTOR
              </span>
              <span className="rounded-md border border-white/12 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] text-white/80">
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
                className="space-y-4 p-5 sm:p-6"
              >
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">State Transition</p>
                  <p className="mt-1.5 font-mono text-[13px] font-semibold text-[#a5b4fc]">{current.transition}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">Enforced Server Invariant</p>
                  <p className="mt-1.5 text-[13px] leading-5 text-white/85">{current.rule}</p>
                </div>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">Audited Record Snapshot</p>
                  <pre className="mt-2 overflow-x-auto rounded-xl border border-white/10 bg-black/45 p-3.5 font-mono text-[11.5px] leading-5 text-[#86efac]">
                    {current.payload}
                  </pre>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Step navigation footer */}
          <div className="flex items-center justify-between border-t border-white/10 bg-[#060912]/70 px-5 py-3">
            <span className="font-mono text-[10.5px] text-white/40">
              Step {activeIdx + 1} of {WORKFLOW_STEPS.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous stage"
                disabled={activeIdx === 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="inline-flex size-7 items-center justify-center rounded-md border border-white/12 bg-white/[0.04] text-white/80 transition-colors hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next stage"
                disabled={activeIdx === WORKFLOW_STEPS.length - 1}
                onClick={() => setActiveIdx((i) => Math.min(WORKFLOW_STEPS.length - 1, i + 1))}
                className="inline-flex size-7 items-center justify-center rounded-md border border-white/12 bg-white/[0.04] text-white/80 transition-colors hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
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
  const maxPerms = Math.max(...roles.map((r) => r.permissionCount), 1);

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
      <div className="min-w-0 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
        {roles.map((role) => {
          const active = role.key === selectedKey;
          const pct = Math.round((role.permissionCount / maxPerms) * 100);
          return (
            <button
              key={role.key}
              type="button"
              onClick={() => setSelectedKey(role.key)}
              className={cn(
                "relative flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors",
                active ? "bg-accent/55" : "hover:bg-surface-muted/70",
              )}
            >
              {active ? (
                <span className="absolute inset-y-0 left-0 w-[3px] bg-primary" aria-hidden="true" />
              ) : null}
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-[13.5px] font-semibold", active ? "text-primary" : "text-foreground")}>
                  {role.label}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-muted">{role.scopeTag}</p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-border/80">
                  <div
                    className={cn("h-full rounded-full transition-all", active ? "bg-primary" : "bg-muted/40")}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular",
                  active
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-surface-muted text-muted",
                )}
              >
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
            className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-7"
          >
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-primary">
                      {current.key}
                    </span>
                    <span className="rounded-md border border-border bg-surface-muted px-2 py-0.5 font-mono text-[10px] text-muted">
                      {current.scopeTag}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-foreground">{current.label}</h3>
                  <p className="mt-1 text-xs leading-5 text-muted">{current.description}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-1.5 font-mono text-[11px] font-medium text-foreground">
                  <Lock className="size-3.5 text-primary" />
                  {current.permissionCount} / {maxPerms} permissions
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4">
                  <p className="mb-3 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-success">
                    Authorised Capabilities
                  </p>
                  <ul className="space-y-2.5">
                    {current.allowed.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-xs leading-5 text-foreground">
                        <Check className="mt-0.5 size-3.5 shrink-0 text-success" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.04] p-4">
                  <p className="mb-3 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-critical">
                    Explicitly Blocked
                  </p>
                  <ul className="space-y-2.5">
                    {current.denied.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-xs leading-5 text-muted">
                        <X className="mt-0.5 size-3.5 shrink-0 text-critical" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted">
              <span className="font-mono text-[11px]">Enforced in RSC guards, Server Actions &amp; REST routes</span>
              <Link
                href="/docs#rbac"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                Inspect full 51-permission matrix
                <ArrowRight className="size-3.5" />
              </Link>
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
              className="group flex w-full items-center justify-between gap-4 py-5 text-left transition-colors"
            >
              <span className="text-[14.5px] font-semibold text-foreground transition-colors group-hover:text-primary">
                {item.q}
              </span>
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted transition-all",
                  open && "border-primary/30 bg-primary/10 text-primary",
                )}
              >
                <Plus
                  className={cn(
                    "size-3.5 text-muted transition-transform duration-200",
                    open && "rotate-45 text-primary",
                  )}
                />
              </span>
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
                  <p className="pb-5 pr-10 text-[13.5px] leading-6 text-muted">{item.a}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
