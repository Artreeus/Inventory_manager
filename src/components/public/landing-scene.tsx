"use client";

import type { PointerEvent } from "react";
import { motion } from "motion/react";
import { Activity, Boxes, ShieldCheck } from "lucide-react";
import styles from "./landing-scene.module.css";

const decks = [styles.lowerDeck, styles.middleDeck, styles.upperDeck];

export function LandingScene() {
  function aim(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const stage = event.currentTarget;
    const { left, top, width, height } = stage.getBoundingClientRect();
    const xPct = (event.clientX - left) / width;
    const yPct = (event.clientY - top) / height;
    const x = xPct - 0.5;
    const y = yPct - 0.5;
    stage.style.setProperty("--tilt-x", `${(-y * 16).toFixed(2)}deg`);
    stage.style.setProperty("--tilt-y", `${(x * 16).toFixed(2)}deg`);
    stage.style.setProperty("--spot-x", `${(xPct * 100).toFixed(1)}%`);
    stage.style.setProperty("--spot-y", `${(yPct * 100).toFixed(1)}%`);
  }

  function reset(event: PointerEvent<HTMLDivElement>) {
    const stage = event.currentTarget;
    stage.style.removeProperty("--tilt-x");
    stage.style.removeProperty("--tilt-y");
    stage.style.removeProperty("--spot-x");
    stage.style.removeProperty("--spot-y");
  }

  return (
    <div
      className={styles.scene}
      aria-hidden="true"
      data-landing-scene
      onPointerMove={aim}
      onPointerLeave={reset}
      onPointerCancel={reset}
    >
      <div className={styles.halo} />
      <div className={styles.camera}>
        <div className={styles.world}>
          <div className={styles.orbit}>
            <span className={styles.orbitNode} />
            <span className={`${styles.orbitNode} ${styles.orbitNodeAlt}`} />
          </div>
          <div className={styles.orbitInner}>
            <span className={`${styles.orbitNode} ${styles.orbitNodeCyan}`} />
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
            {decks.map((deck, index) => (
              <div key={deck} className={`${styles.deck} ${deck}`}>
                <div className={styles.deckFront} />
                <div className={styles.deckSide} />
                <div className={styles.deckTop}>
                  {index === decks.length - 1 ? (
                    <div className={styles.core}>
                      <span className={styles.coreMark} />
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {/* Floating rotating 3D crystal cube + holographic gyro ring above the stack */}
            <div className={styles.crystalMount}>
              <div className={styles.holoRing} />
              <div className={styles.crystalCube}>
                <div className={styles.crystalHeart} />
                <div className={`${styles.crystalFace} ${styles.cFront}`} />
                <div className={`${styles.crystalFace} ${styles.cBack}`} />
                <div className={`${styles.crystalFace} ${styles.cRight}`} />
                <div className={`${styles.crystalFace} ${styles.cLeft}`} />
                <div className={`${styles.crystalFace} ${styles.cTop}`} />
                <div className={`${styles.crystalFace} ${styles.cBottom}`} />
              </div>
            </div>
          </div>

          <div className={styles.ports}>
            <span className={styles.port} />
            <span className={styles.port} />
            <span className={styles.port} />
          </div>
        </div>

        {/* Floating Z-layered glass micro-telemetry badges */}
        <div className={`${styles.badge} ${styles.badgeTopLeft} px-3 py-2`}>
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-lg bg-[#9af5d9]/15 text-[#9af5d9] ring-1 ring-[#9af5d9]/30">
              <Boxes className="size-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-[#f6f7ff]">Asset Registry</p>
              <p className="font-mono text-[9.5px] text-[#9af5d9]">7 Wings · Synced</p>
            </div>
          </div>
        </div>

        <div className={`${styles.badge} ${styles.badgeTopRight} px-3 py-2`}>
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#9af5d9] opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-[#9af5d9]" />
            </span>
            <ShieldCheck className="size-3.5 text-[#b6c8ff]" />
            <span className="text-[11px] font-semibold text-[#f6f7ff]">6-Role RBAC</span>
          </div>
        </div>

        <div className={`${styles.badge} ${styles.badgeBottomRight} px-3 py-2`}>
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-lg bg-[#b6c8ff]/15 text-[#b6c8ff] ring-1 ring-[#b6c8ff]/30">
              <Activity className="size-3.5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-[#f6f7ff]">Live SLA Engine</p>
              <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  animate={{ x: ["-45%", "145%"] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                  className="h-full w-1/2 rounded-full bg-linear-to-r from-[#b6c8ff] via-[#c5bbff] to-[#9af5d9]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
