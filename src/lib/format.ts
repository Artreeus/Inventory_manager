const DEFAULT_TZ = "Asia/Dhaka";

export function resolveLocale(locale?: string | null): string {
  return locale === "bn" ? "bn-BD" : "en-GB";
}

export function formatDate(
  value: Date | string | null | undefined,
  locale = "en",
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" },
  timeZone = DEFAULT_TZ,
): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(resolveLocale(locale), { ...options, timeZone }).format(date);
}

export function formatDateTime(
  value: Date | string | null | undefined,
  locale = "en",
  timeZone = DEFAULT_TZ,
): string {
  return formatDate(
    value,
    locale,
    { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false },
    timeZone,
  );
}

export function formatRelativeTime(
  value: Date | string | null | undefined,
  locale = "en",
): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(resolveLocale(locale), { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["week", 60 * 60 * 24 * 7],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
    ["second", 1],
  ];
  for (const [unit, seconds] of units) {
    if (Math.abs(diffSeconds) >= seconds || unit === "second") {
      return rtf.format(Math.round(diffSeconds / seconds), unit);
    }
  }
  return "—";
}

export function formatCurrency(value: number | string | { toString(): string } | null | undefined, locale = "en"): string {
  if (value === null || value === undefined) return "—";
  const numeric = typeof value === "number" ? value : Number(value.toString());
  if (!Number.isFinite(numeric)) return "—";
  return new Intl.NumberFormat(resolveLocale(locale), {
    style: "currency",
    currency: "BDT",
    maximumFractionDigits: 0,
  }).format(numeric);
}

export function formatNumber(value: number | null | undefined, locale = "en", options?: Intl.NumberFormatOptions): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat(resolveLocale(locale), options).format(value);
}

export function formatPercent(value: number | null | undefined, locale = "en", digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(resolveLocale(locale), {
    style: "percent",
    maximumFractionDigits: digits,
  }).format(value / 100);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function humanize(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function toDate(value: string | Date | undefined | null): Date | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function startOfDayUtc(value: Date): Date {
  const d = new Date(value);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export function endOfDayUtc(value: Date): Date {
  const d = new Date(value);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

export function toUtcIso(value: Date | string): string {
  return (typeof value === "string" ? new Date(value) : value).toISOString();
}
