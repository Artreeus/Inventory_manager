"use client";

import { useState } from "react";
import Image from "next/image";
import { defaultAssetImagePath } from "@/lib/client-image";
import { cn } from "@/lib/utils";

export function AssetImage({
  src,
  alt,
  categoryCode,
  categoryName,
  manufacturer,
  variant = "card",
  className,
}: {
  src?: string | null;
  alt: string;
  categoryCode?: string | null;
  categoryName?: string | null;
  manufacturer?: string | null;
  variant?: "thumb" | "card" | "detail";
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasCustomImage = Boolean(src) && failedSrc !== src;
  const fallbackSvg = defaultAssetImagePath(categoryCode, alt, manufacturer);
  const resolvedSrc = hasCustomImage && src ? src : fallbackSvg;

  return (
    <div className={cn("relative overflow-hidden bg-surface-muted", className)}>
      <Image
        src={resolvedSrc}
        alt={alt}
        fill
        unoptimized
        sizes={
          variant === "thumb"
            ? "40px"
            : variant === "detail"
              ? "(max-width: 1280px) 100vw, 480px"
              : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px"
        }
        className={cn(
          "object-cover transition-transform duration-300",
          variant === "card" && "group-hover:scale-[1.04]",
        )}
        onError={() => {
          if (src && failedSrc !== src) {
            setFailedSrc(src);
          }
        }}
      />
      {!hasCustomImage && variant !== "thumb" && (manufacturer || categoryName) ? (
        <div className="pointer-events-none absolute bottom-2 right-2.5 flex items-center gap-1.5">
          {manufacturer ? (
            <span className="max-w-[120px] truncate rounded-md border border-white/15 bg-slate-950/70 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-100 backdrop-blur-xs">
              {manufacturer}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
