"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Layers3, ShieldCheck, Workflow } from "lucide-react";
import { Brand } from "@/components/layout/brand";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const PILLARS = [
  {
    icon: Layers3,
    title: "Complete asset lifecycle",
    text: "Registration, assignment, transfer, maintenance and disposal — with immutable history.",
  },
  {
    icon: Workflow,
    title: "Service desk that closes the loop",
    text: "Unique ticket numbers, SLA targets, technician workflow and employee confirmation.",
  },
  {
    icon: ShieldCheck,
    title: "Accountable by design",
    text: "Role-based access, wing-level scoping and an append-only audit trail.",
  },
];

const METRICS = [
  { label: "Wings", value: "07" },
  { label: "RBAC Roles", value: "06" },
  { label: "SLA Engine", value: "Live" },
];

export function LoginShowcase({ description }: { description: string }) {
  return (
    <aside className="sidebar-grid relative hidden overflow-hidden bg-sidebar px-10 py-8 text-white lg:flex lg:flex-col lg:justify-between">
      {/* Generated isometric network backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-right opacity-30 mix-blend-screen"
        style={{ backgroundImage: "url('/images/login-hero-bg.webp')" }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0c1220]/95 via-[#0c1220]/80 to-[#111c36]/75"
      />

      {/* Animated ambient glow orbs */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -right-28 -top-20 size-96 rounded-full bg-[#3450d3]/25 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.38, 0.2] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
        className="pointer-events-none absolute -bottom-24 -left-20 size-80 rounded-full bg-[#6382ff]/15 blur-3xl"
      />

      {/* Top bar */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT }}
        className="relative flex items-center justify-between"
      >
        <Brand inverse href="/" subtitle="National Administrative Complex" />
        <Link
          href="/docs"
          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-white/70 backdrop-blur-sm transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
        >
          System documentation <ArrowUpRight className="size-3" />
        </Link>
      </motion.div>

      {/* Center hero copy + animated pillars */}
      <div className="relative max-w-lg py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT }}
          className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-white/60 backdrop-blur-sm"
        >
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#6382ff] opacity-75" />
            <span className="relative inline-flex size-1.5 rounded-full bg-[#6382ff]" />
          </span>
          Enterprise ICT operations
        </motion.div>

        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.14, ease: EASE_OUT }}
          className="text-[30px] font-semibold leading-[1.15] tracking-tight text-white"
        >
          One accountable record for every asset and every service request.
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2, ease: EASE_OUT }}
          className="mt-4 max-w-md text-[13px] leading-6 text-white/60"
        >
          {description}
        </motion.p>

        {/* Animated telemetry pills */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.26, ease: EASE_OUT }}
          className="mt-6 grid grid-cols-3 gap-2.5"
        >
          {METRICS.map((metric, idx) => (
            <motion.div
              key={metric.label}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.3 + idx * 0.06, ease: EASE_OUT }}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 backdrop-blur-sm"
            >
              <p className="font-mono text-[15px] font-semibold text-white">{metric.value}</p>
              <p className="text-[10px] uppercase tracking-wider text-white/45">{metric.label}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* Staggered pillars */}
        <div className="mt-7 grid gap-3.5">
          {PILLARS.map((item, idx) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.36 + idx * 0.08, ease: EASE_OUT }}
              className="group flex gap-3 rounded-lg border border-transparent p-2 -mx-2 transition-colors hover:border-white/10 hover:bg-white/[0.03]"
            >
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/5 transition-colors group-hover:border-[#6382ff]/40 group-hover:bg-[#3450d3]/20">
                <item.icon className="size-4 text-white/75 transition-colors group-hover:text-[#93abff]" />
              </span>
              <div>
                <p className="text-[12px] font-medium text-white/90">{item.title}</p>
                <p className="mt-0.5 text-[11px] leading-5 text-white/45">{item.text}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.55 }}
        className="relative flex items-center justify-between border-t border-white/10 pt-5 text-[10px] uppercase tracking-wider text-white/35"
      >
        <span>Seven wings · Six roles · One operational record</span>
        <span>ICT Division</span>
      </motion.div>
    </aside>
  );
}
