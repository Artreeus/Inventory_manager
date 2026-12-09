import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex size-8 items-center justify-center rounded-md bg-primary text-white shadow-sm", className)}>
      <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden="true">
        <path d="M4 7h16M4 12h10M4 17h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="18.5" cy="12" r="1.6" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Brand({
  compact = false,
  inverse = false,
  href = "/",
  subtitle,
}: {
  compact?: boolean;
  inverse?: boolean;
  href?: string;
  subtitle?: string;
}) {
  return (
    <Link href={href} aria-label={compact ? "ICT-AMS" : undefined} className="group flex items-center gap-2.5">
      <BrandMark className={inverse ? "bg-white/10 ring-1 ring-white/15" : undefined} />
      {!compact ? (
        <span className="min-w-0 leading-tight">
          <span className={cn("block text-[13px] font-semibold tracking-tight", inverse ? "text-white" : "text-foreground")}>
            ICT<span className={inverse ? "text-white/45" : "text-muted"}>·</span>AMS
          </span>
          <span className={cn("block truncate text-[10px] uppercase tracking-[0.14em]", inverse ? "text-white/40" : "text-muted")}>
            {subtitle ?? "Asset & Service Management"}
          </span>
        </span>
      ) : null}
    </Link>
  );
}
