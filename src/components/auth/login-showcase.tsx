"use client";

import type { PointerEvent } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  Cpu,
  Layers3,
  Lock,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import { Brand } from "@/components/layout/brand";
import styles from "./login-showcase.module.css";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const METRICS = [
  { label: "Wings", value: "07", accent: "from-indigo-400 to-sky-300" },
  { label: "RBAC Roles", value: "06", accent: "from-cyan-300 to-emerald-300" },
  { label: "SLA Engine", value: "Live", accent: "from-violet-300 to-indigo-300" },
];

const HIGHLIGHTS = [
  { icon: Layers3, label: "Full asset lifecycle" },
  { icon: Workflow, label: "Closed-loop SLA desk" },
  { icon: ShieldCheck, label: "Immutable audit trail" },
];

export function LoginShowcase({ description }: { description: string }) {
  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse") return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const xPct = (event.clientX - rect.left) / rect.width;
    const yPct = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--spot-x", `${(xPct * 100).toFixed(1)}%`);
    el.style.setProperty("--spot-y", `${(yPct * 100).toFixed(1)}%`);
    el.style.setProperty("--tilt-x", `${((0.5 - yPct) * 18).toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${((xPct - 0.5) * 22).toFixed(2)}deg`);
  }

  function handlePointerLeave(event: PointerEvent<HTMLElement>) {
    const el = event.currentTarget;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--spot-x", "50%");
    el.style.setProperty("--spot-y", "45%");
  }

  return (
    <aside
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`${styles.stage} relative hidden overflow-hidden bg-[#060914] px-10 py-8 text-white lg:flex lg:flex-col lg:justify-between`}
    >
      {/* Layered aurora backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_70%_at_18%_12%,rgba(52,80,211,0.34),transparent_60%),radial-gradient(ellipse_75%_65%_at_86%_82%,rgba(14,165,233,0.22),transparent_62%),linear-gradient(155deg,#060914_0%,#0b132b_52%,#090e1f_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-20 mix-blend-screen"
        style={{ backgroundImage: "url('/images/login-hero-bg.webp')" }}
      />

      {/* Interactive pointer spotlight + receding 3D floor grid */}
      <div aria-hidden="true" className={styles.spotlight} />
      <div aria-hidden="true" className={styles.floorGrid} />

      {/* Drifting aurora orbs */}
      <motion.div
        aria-hidden="true"
        animate={{ x: [0, 32, -16, 0], y: [0, -22, 18, 0], scale: [1, 1.14, 0.96, 1] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -right-24 -top-24 size-[420px] rounded-full bg-indigo-500/25 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        animate={{ x: [0, -28, 22, 0], y: [0, 26, -16, 0], scale: [1, 1.18, 0.94, 1] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut", delay: 1.5 }}
        className="pointer-events-none absolute -bottom-28 -left-24 size-[380px] rounded-full bg-cyan-500/18 blur-3xl"
      />
      <motion.div
        aria-hidden="true"
        animate={{ opacity: [0.16, 0.34, 0.16], scale: [0.92, 1.12, 0.92] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
        className="pointer-events-none absolute left-1/2 top-1/3 size-72 -translate-x-1/2 rounded-full bg-violet-500/20 blur-3xl"
      />

      {/* Top navigation bar */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
        className="relative z-10 flex items-center justify-between"
      >
        <Brand inverse href="/" subtitle="National Administrative Complex" />
        <Link
          href="/docs"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[11px] font-medium text-white/80 backdrop-blur-md transition-all hover:border-indigo-400/50 hover:bg-indigo-500/15 hover:text-white"
        >
          System documentation <ArrowUpRight className="size-3.5" />
        </Link>
      </motion.div>

      {/* Center: Interactive 3D Cube + Gyroscope Rings + Floating Parallax HUD Cards */}
      <div className="relative z-10 my-auto py-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, ease: EASE_OUT }}
          className={`${styles.sceneWrap} mx-auto max-w-[500px]`}
        >
          <div className={styles.camera}>
            <div className={styles.coreGlow} />

            {/* 3D Orbital Gyro Rings */}
            <div className={`${styles.orbitPlane} ${styles.orbitC}`} aria-hidden="true">
              <div className={`${styles.ring} ${styles.ringOuter}`}>
                <span className={`${styles.node} ${styles.nodeEmerald}`} />
              </div>
            </div>
            <div className={`${styles.orbitPlane} ${styles.orbitA}`} aria-hidden="true">
              <div className={styles.ring}>
                <span className={styles.node} />
              </div>
            </div>
            <div className={`${styles.orbitPlane} ${styles.orbitB}`} aria-hidden="true">
              <div className={`${styles.ring} ${styles.ringAlt}`}>
                <span className={`${styles.node} ${styles.nodeViolet}`} />
              </div>
            </div>

            {/* True 6-Face Rotating 3D Glass Core Cube */}
            <div className={styles.cubeFloat} aria-hidden="true">
              <div className={styles.cube}>
                <div className={styles.innerCore} />
                <div className={`${styles.face} ${styles.front}`}>
                  <Cpu className="size-8 text-indigo-200/90 drop-shadow-[0_0_12px_rgba(129,140,248,0.8)]" />
                </div>
                <div className={`${styles.face} ${styles.back}`}>
                  <Boxes className="size-8 text-cyan-200/90 drop-shadow-[0_0_12px_rgba(56,189,248,0.8)]" />
                </div>
                <div className={`${styles.face} ${styles.right}`}>
                  <ShieldCheck className="size-8 text-emerald-200/90 drop-shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
                </div>
                <div className={`${styles.face} ${styles.left}`}>
                  <Workflow className="size-8 text-violet-200/90 drop-shadow-[0_0_12px_rgba(167,139,250,0.8)]" />
                </div>
                <div className={`${styles.face} ${styles.top}`}>
                  <Sparkles className="size-7 text-sky-200/90" />
                </div>
                <div className={`${styles.face} ${styles.bottom}`}>
                  <Lock className="size-7 text-indigo-200/80" />
                </div>
              </div>
            </div>
          </div>

          {/* Floating 3D Glassmorphic Telemetry HUD Cards */}
          <div className={`${styles.hudCard} ${styles.hudTopLeft} px-3.5 py-2.5`}>
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
                <Boxes className="size-3.5" />
              </span>
              <div>
                <p className="text-[11px] font-semibold text-white">Asset Inventory</p>
                <p className="font-mono text-[10px] text-cyan-300">Live Tracking · 7 Wings</p>
              </div>
            </div>
            <div className="mt-2 flex items-end gap-1" aria-hidden="true">
              {[42, 74, 58, 92, 68, 86, 62].map((h, i) => (
                <motion.span
                  key={i}
                  animate={{ height: [`${Math.max(24, h - 22)}%`, `${h}%`, `${Math.max(28, h - 18)}%`] }}
                  transition={{ duration: 2.2 + i * 0.25, repeat: Infinity, ease: "easeInOut" }}
                  style={{ height: `${h}%` }}
                  className="w-1.5 rounded-full bg-gradient-to-t from-indigo-500 to-cyan-300"
                />
              ))}
              <div className="ml-auto h-5" />
            </div>
          </div>

          <div className={`${styles.hudCard} ${styles.hudTopRight} px-3 py-2`}>
            <div className="flex items-center gap-2">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
              </span>
              <span className="text-[11px] font-semibold text-white">RBAC Guard</span>
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-emerald-300">
                6 Roles
              </span>
            </div>
          </div>

          <div className={`${styles.hudCard} ${styles.hudBottomRight} px-3.5 py-2.5`}>
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/30">
                <Activity className="size-3.5" />
              </span>
              <div>
                <p className="text-[11px] font-semibold text-white">SLA Service Desk</p>
                <p className="text-[10px] text-white/55">Real-time ticket escalation</p>
              </div>
            </div>
            <div className="mt-2 h-1.5 w-36 overflow-hidden rounded-full bg-white/10">
              <motion.div
                animate={{ x: ["-40%", "140%"] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                className="h-full w-1/2 rounded-full bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-300"
              />
            </div>
          </div>

          <div className={`${styles.hudCard} ${styles.hudBottomLeft} hidden px-3 py-2 xl:block`}>
            <div className="flex items-center gap-1.5 text-[10.5px] text-white/80">
              <ShieldCheck className="size-3.5 text-indigo-300" />
              <span className="font-mono">Audit Trail · Active</span>
            </div>
          </div>
        </motion.div>

        {/* Crisp modern headline + metrics */}
        <div className="mx-auto mt-3 max-w-lg">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.12, ease: EASE_OUT }}
            className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo-200 backdrop-blur-sm"
          >
            <Sparkles className="size-3 text-cyan-300" />
            Enterprise ICT Command Platform
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.18, ease: EASE_OUT }}
            className="text-[31px] font-semibold leading-[1.14] tracking-tight text-white"
          >
            One{" "}
            <span className="bg-gradient-to-r from-indigo-300 via-sky-200 to-cyan-300 bg-clip-text text-transparent">
              accountable record
            </span>{" "}
            for every asset and service request.
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.24, ease: EASE_OUT }}
            className="mt-3 max-w-md text-[13px] leading-6 text-slate-300/80"
          >
            {description}
          </motion.p>

          {/* Animated Glass Metric Tiles */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.3, ease: EASE_OUT }}
            className="mt-5 grid grid-cols-3 gap-2.5"
          >
            {METRICS.map((metric, idx) => (
              <motion.div
                key={metric.label}
                whileHover={{ y: -3, scale: 1.02 }}
                transition={{ type: "spring", stiffness: 360, damping: 24 }}
                className={`${styles.shimmerBorder} rounded-xl border border-white/12 bg-white/[0.05] px-3.5 py-2.5 backdrop-blur-md`}
                style={{ animationDelay: `${idx * 1.2}s` }}
              >
                <p className={`bg-gradient-to-r ${metric.accent} bg-clip-text font-mono text-[17px] font-bold text-transparent`}>
                  {metric.value}
                </p>
                <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-300/65">
                  {metric.label}
                </p>
              </motion.div>
            ))}
          </motion.div>

          {/* Compact feature pills */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.38, ease: EASE_OUT }}
            className="mt-5 flex flex-wrap items-center gap-2"
          >
            {HIGHLIGHTS.map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-200/85 backdrop-blur-sm"
              >
                <item.icon className="size-3.5 text-cyan-300" />
                {item.label}
              </span>
            ))}
          </motion.div>
        </div>
      </div>

      {/* Bottom footer bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.5 }}
        className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 text-[10px] uppercase tracking-wider text-slate-400/75"
      >
        <span>Seven wings · Six roles · Zero-trust audit</span>
        <span className="font-mono text-indigo-300/80">ICT Division</span>
      </motion.div>
    </aside>
  );
}
