"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import {
  ASSET_STATUS_STYLES,
  PRIORITY_STYLES,
  TICKET_STATUS_STYLES,
  type AssetConditionValue,
  type AssetStatusValue,
  type PriorityValue,
  type TicketStatusValue,
} from "@/lib/constants";
import { cn } from "@/lib/utils";

const SLA_STYLES: Record<string, string> = {
  ON_TRACK: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  AT_RISK: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  BREACHED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
  PAUSED: "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
  MET: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  NO_SLA: "bg-neutral-100 text-neutral-500 border-neutral-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
};

const TRANSFER_STYLES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  APPROVED: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
  CANCELLED: "bg-neutral-100 text-neutral-500 border-neutral-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
};

const CONDITION_STYLES: Record<AssetConditionValue, string> = {
  EXCELLENT: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
  GOOD: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70",
  FAIR: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  POOR: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70",
  DAMAGED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
};

export function TicketStatusBadge({ status, className }: { status: TicketStatusValue | string; className?: string }) {
  const t = useTranslations("status.ticket");
  return (
    <Badge className={cn(TICKET_STATUS_STYLES[status as TicketStatusValue], className)}>
      {t(status as TicketStatusValue)}
    </Badge>
  );
}

export function PriorityBadge({ priority, className }: { priority: PriorityValue | string; className?: string }) {
  const t = useTranslations("status.priority");
  return (
    <Badge className={cn(PRIORITY_STYLES[priority as PriorityValue], className)}>
      {t(priority as PriorityValue)}
    </Badge>
  );
}

export function AssetStatusBadge({ status, className }: { status: AssetStatusValue | string; className?: string }) {
  const t = useTranslations("status.asset");
  return (
    <Badge className={cn(ASSET_STATUS_STYLES[status as AssetStatusValue], className)}>
      {t(status as AssetStatusValue)}
    </Badge>
  );
}

export function AssetConditionBadge({ condition, className }: { condition: AssetConditionValue | string; className?: string }) {
  const t = useTranslations("status.condition");
  const value = condition as AssetConditionValue;
  const style = CONDITION_STYLES[value] ?? CONDITION_STYLES.GOOD;
  return (
    <Badge className={cn(style, className)}>
      {t(value)}
    </Badge>
  );
}

export function SlaBadge({ state, className }: { state: string; className?: string }) {
  const t = useTranslations("status.sla");
  return (
    <Badge className={cn(SLA_STYLES[state] ?? SLA_STYLES.NO_SLA, className)}>
      {t(state as "ON_TRACK")}
    </Badge>
  );
}

export function TransferStatusBadge({ status, className }: { status: string; className?: string }) {
  const t = useTranslations("status.transfer");
  return (
    <Badge className={cn(TRANSFER_STYLES[status] ?? TRANSFER_STYLES.PENDING, className)}>
      {t(status as "PENDING")}
    </Badge>
  );
}

export function CountBadge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "blue" | "red" }) {
  return (
    <Badge variant={tone === "blue" ? "blue" : tone === "red" ? "red" : "neutral"} className="tabular">
      {children}
    </Badge>
  );
}
