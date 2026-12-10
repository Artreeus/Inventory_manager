"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Sleek 3D isometric cube + orbital ring loader for route and tab transitions.
 */
export function RouteLoader3D({
  label = "Loading view…",
  compact = false,
  className,
}: {
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  const size = compact ? 22 : 44;
  const half = size / 2;

  const faceBase =
    "absolute inset-0 rounded-[4px] border border-[#6382ff]/55 bg-gradient-to-br from-[#3450d3]/40 to-[#6382ff]/15 backdrop-blur-xs shadow-[inset_0_0_12px_rgba(99,130,255,0.28)]";

  return (
    <div className={cn("flex items-center justify-center gap-3", className)} role="status" aria-live="polite">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size * 1.7, height: size * 1.7, perspective: 700 }}
      >
        {/* Orbital ring */}
        <motion.div
          aria-hidden="true"
          animate={{ rotateZ: 360 }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 rounded-full border border-dashed border-[#6382ff]/40"
        />

        {/* 3D rotating cube */}
        <motion.div
          aria-hidden="true"
          animate={{
            rotateX: [0, 360],
            rotateY: [0, 360],
          }}
          transition={{
            duration: 3.4,
            repeat: Infinity,
            ease: "linear",
          }}
          style={{
            width: size,
            height: size,
            transformStyle: "preserve-3d",
          }}
          className="relative"
        >
          <span className={faceBase} style={{ transform: `translateZ(${half}px)` }} />
          <span className={faceBase} style={{ transform: `rotateY(180deg) translateZ(${half}px)` }} />
          <span className={faceBase} style={{ transform: `rotateY(90deg) translateZ(${half}px)` }} />
          <span className={faceBase} style={{ transform: `rotateY(-90deg) translateZ(${half}px)` }} />
          <span className={faceBase} style={{ transform: `rotateX(90deg) translateZ(${half}px)` }} />
          <span className={faceBase} style={{ transform: `rotateX(-90deg) translateZ(${half}px)` }} />
        </motion.div>
      </div>

      {label ? (
        <div className="flex flex-col">
          <span className={cn("font-medium tracking-tight text-foreground", compact ? "text-[12px]" : "text-[13px]")}>
            {label}
          </span>
          {!compact ? (
            <span className="text-[11px] text-muted">Syncing operational records</span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
