import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "./card";

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted">{eyebrow}</div> : null}
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-[22px]">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-[13px] leading-5 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

const TONES = {
  default: "text-foreground/75 bg-surface-muted border-border",
  blue: "text-blue-700 bg-blue-50 border-blue-100 dark:text-blue-300 dark:bg-blue-950/60 dark:border-blue-800/70",
  green: "text-emerald-700 bg-emerald-50 border-emerald-100 dark:text-emerald-300 dark:bg-emerald-950/60 dark:border-emerald-800/70",
  amber: "text-amber-800 bg-amber-50 border-amber-100 dark:text-amber-300 dark:bg-amber-950/60 dark:border-amber-800/70",
  red: "text-rose-700 bg-rose-50 border-rose-100 dark:text-rose-300 dark:bg-rose-950/60 dark:border-rose-800/70",
  indigo: "text-indigo-700 bg-indigo-50 border-indigo-100 dark:text-indigo-300 dark:bg-indigo-950/60 dark:border-indigo-800/70",
  slate: "text-slate-700 bg-slate-100 border-slate-200 dark:text-slate-300 dark:bg-slate-800/80 dark:border-slate-700",
} as const;

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  href,
  delta,
  className,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof TONES;
  href?: string;
  delta?: { value: string; positive?: boolean };
  className?: string;
}) {
  const content = (
    <Card
      className={cn(
        "group relative overflow-hidden p-4 transition-all duration-200",
        href && "hover:-translate-y-0.5 hover:border-border-strong hover:bg-surface-muted/40 hover:shadow-md",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</div>
          <div className="mt-1.5 text-[24px] font-semibold leading-none tracking-tight text-foreground tabular">{value}</div>
          {hint ? <div className="mt-2 text-[11px] leading-4 text-muted">{hint}</div> : null}
        </div>
        {Icon ? (
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md border", TONES[tone])}>
            <Icon className="size-4" />
          </span>
        ) : null}
      </div>
      {delta ? (
        <div className={cn("mt-3 inline-flex items-center gap-1 text-[11px] font-medium", delta.positive ? "text-success" : "text-critical")}>
          {delta.value}
        </div>
      ) : null}
      {href ? (
        <ArrowUpRight className="absolute bottom-3 right-3 size-3.5 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
      ) : null}
    </Card>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      {Icon ? (
        <div className="mb-3 flex size-10 items-center justify-center rounded-lg border border-border bg-surface-muted text-muted">
          <Icon className="size-5" />
        </div>
      ) : null}
      <p className="text-[13px] font-medium text-foreground">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-xs leading-5 text-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function DetailList({
  items,
  className,
}: {
  items: { label: React.ReactNode; value: React.ReactNode }[];
  className?: string;
}) {
  return (
    <dl className={cn("space-y-2", className)}>
      {items.map((item, index) => (
        <div key={index} className="flex items-start justify-between gap-3 text-[12px]">
          <dt className="text-muted">{item.label}</dt>
          <dd className="max-w-[62%] break-words text-right font-medium text-foreground">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InfoBanner({
  tone = "blue",
  icon: Icon,
  children,
  className,
}: {
  tone?: "blue" | "amber" | "red" | "green" | "neutral";
  icon?: LucideIcon;
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    blue: "border-blue-200 bg-blue-50/70 text-blue-900 dark:border-blue-800/70 dark:bg-blue-950/45 dark:text-blue-200",
    amber: "border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/45 dark:text-amber-200",
    red: "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/45 dark:text-rose-200",
    green: "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/45 dark:text-emerald-200",
    neutral: "border-border bg-surface-muted text-foreground/80",
  };
  return (
    <div className={cn("flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-xs leading-5", styles[tone], className)}>
      {Icon ? <Icon className="mt-0.5 size-3.5 shrink-0" /> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
