"use client";

import type { PointerEvent } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import styles from "./login-showcase.module.css";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const DECKS = [styles.lowerDeck, styles.middleDeck, styles.upperDeck];

const STATS = [
  { value: "7", label: "Configurable wings" },
  { value: "6", label: "Access roles" },
  { value: "EN / বাংলা", label: "Interface languages" },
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
    el.style.setProperty("--tilt-x", `${((0.5 - yPct) * 14).toFixed(2)}deg`);
    el.style.setProperty("--tilt-y", `${((xPct - 0.5) * 14).toFixed(2)}deg`);
  }

  function handlePointerLeave(event: PointerEvent<HTMLElement>) {
    const el = event.currentTarget;
    el.style.setProperty("--tilt-x", "0deg");
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--spot-x", "56%");
    el.style.setProperty("--spot-y", "42%");
  }

  return (
    <aside
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`${styles.stage} relative isolate hidden overflow-hidden border-r border-white/10 bg-[#080b16] px-10 py-8 text-white lg:flex lg:flex-col lg:justify-between`}
    >
      {/* Matching landing-page nocturnal lighting + architectural grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_83%_24%,#19244d_0%,transparent_57%),radial-gradient(ellipse_at_0%_72%,#121c30_0%,transparent_57%)]"
      />
      <div
        aria-hidden="true"
        className="arch-grid-dark pointer-events-none absolute inset-0 -z-10 opacity-50 [mask-image:linear-gradient(180deg,#000,transparent_90%)]"
      />
      <div aria-hidden="true" className={styles.spotlight} />

      {/* Top bar */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: EASE_OUT }}
        className="relative z-10 flex items-center justify-between"
      >
        <Brand inverse href="/" subtitle="National Administrative Complex" />
        <Link
          href="/docs"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-medium text-[#c2cdfb] backdrop-blur-sm transition-colors hover:border-[#a7f2d8]/40 hover:bg-white/[0.08] hover:text-white"
        >
          System documentation <ArrowUpRight className="size-3.5" />
        </Link>
      </motion.div>

      {/* Center: Signature Isometric 3D Architecture + Headline */}
      <div className="relative z-10 my-auto flex flex-col justify-center py-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE_OUT }}
          className={styles.scene}
          aria-hidden="true"
        >
          <div className={styles.halo} />
          <div className={styles.camera}>
            <div className={styles.world}>
              <div className={styles.orbit}>
                <span className={styles.orbitDot} />
                <span className={`${styles.orbitDot} ${styles.orbitDotAlt}`} />
              </div>
              <div className={styles.ground} />
              <div className={styles.board}>
                <div className={styles.boardFront} />
                <div className={styles.boardSide} />
                <div className={styles.traces}>
                  <span className={styles.trace} />
                  <span className={styles.trace} />
                  <span className={styles.trace} />
                  <span className={styles.trace} />
                </div>
              </div>
              <div className={styles.stack}>
                {DECKS.map((deck, index) => (
                  <div key={deck} className={`${styles.deck} ${deck}`}>
                    <div className={styles.deckFront} />
                    <div className={styles.deckSide} />
                    <div className={styles.deckTop}>
                      {index === DECKS.length - 1 ? (
                        <div className={styles.core}>
                          <span className={styles.coreMark} />
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
              <div className={styles.ports}>
                <span className={styles.port} />
                <span className={styles.port} />
                <span className={styles.port} />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Matching landing-page editorial typography */}
        <div className="mx-auto mt-2 w-full max-w-lg">
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: EASE_OUT }}
            className="flex items-center gap-2 text-xs font-medium text-[#c2cdfb]"
          >
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full bg-[#9af5d9] shadow-[0_0_12px_#80efcbb3]"
            />
            ICT operations across seven wings
          </motion.p>

          <motion.h2
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16, ease: EASE_OUT }}
            className="mt-3 text-[clamp(1.9rem,2.7vw,2.45rem)] font-semibold leading-[1.08] tracking-[-0.045em] text-[#f6f7ff]"
          >
            Centralised ICT{" "}
            <span className="bg-linear-to-r from-[#b6c8ff] via-[#c5bbff] to-[#9ee8e1] bg-clip-text text-transparent">
              Asset Inventory
            </span>{" "}
            &amp; Service Desk.
          </motion.h2>

          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.22, ease: EASE_OUT }}
            className="mt-3 max-w-[44ch] text-[13.5px] leading-6 text-[#b8c1dc]"
          >
            {description}
          </motion.p>
        </div>
      </div>

      {/* Bottom architectural stat strip matching landing page */}
      <motion.dl
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3, ease: EASE_OUT }}
        className="relative z-10 grid grid-cols-3 gap-6 border-t border-white/12 pt-5"
      >
        {STATS.map((stat) => (
          <div key={stat.label} className="flex min-w-0 flex-col-reverse gap-0.5">
            <dt className="truncate text-[11px] text-[#a7b3d2]">{stat.label}</dt>
            <dd className="text-[18px] font-semibold leading-tight tracking-tight text-[#ecf0ff]">{stat.value}</dd>
          </div>
        ))}
      </motion.dl>
    </aside>
  );
}
