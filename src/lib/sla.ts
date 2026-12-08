import type { Priority } from "@prisma/client";

export type WorkHours = {
  timezoneOffsetMinutes: number;
  startMinute: number;
  endMinute: number;
  /** 0 = Sunday … 6 = Saturday */
  workingDays: number[];
};

export const DEFAULT_WORK_HOURS: WorkHours = {
  timezoneOffsetMinutes: 360, // Asia/Dhaka (UTC+6, no DST)
  startMinute: 9 * 60,
  endMinute: 17 * 60,
  workingDays: [0, 1, 2, 3, 4], // Sunday–Thursday
};

export const DEFAULT_SLA_MINUTES: Record<Priority, { response: number; resolution: number }> = {
  CRITICAL: { response: 15, resolution: 4 * 60 },
  HIGH: { response: 60, resolution: 8 * 60 },
  NORMAL: { response: 4 * 60, resolution: 2 * 8 * 60 },
  LOW: { response: 8 * 60, resolution: 5 * 8 * 60 },
};

export function dhakaDateKey(date: Date, offsetMinutes = 360): string {
  const local = new Date(date.getTime() + offsetMinutes * 60_000);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}-${String(
    local.getUTCDate(),
  ).padStart(2, "0")}`;
}

function localParts(date: Date, offsetMinutes: number) {
  const local = new Date(date.getTime() + offsetMinutes * 60_000);
  return {
    day: local.getUTCDay(),
    minuteOfDay: local.getUTCHours() * 60 + local.getUTCMinutes(),
    dateKey: dhakaDateKey(date, offsetMinutes),
  };
}

export function isWorkingMoment(date: Date, hours: WorkHours, holidays: Set<string>): boolean {
  const { day, minuteOfDay, dateKey } = localParts(date, hours.timezoneOffsetMinutes);
  return (
    hours.workingDays.includes(day) &&
    !holidays.has(dateKey) &&
    minuteOfDay >= hours.startMinute &&
    minuteOfDay < hours.endMinute
  );
}

/** Adds working minutes, skipping nights, weekends (configured days) and holidays. */
export function addWorkingMinutes(
  start: Date,
  minutes: number,
  hours: WorkHours = DEFAULT_WORK_HOURS,
  holidays: Set<string> = new Set(),
): Date {
  if (minutes <= 0) return new Date(start);
  let cursor = new Date(start);
  let remaining = Math.round(minutes);
  let guard = 0;

  while (remaining > 0) {
    if (guard++ > 100_000) throw new Error("SLA calculation exceeded iteration guard.");
    const parts = localParts(cursor, hours.timezoneOffsetMinutes);
    if (!hours.workingDays.includes(parts.day) || holidays.has(parts.dateKey)) {
      // Jump to next local midnight.
      const nextLocalMidnight = (Math.floor((cursor.getTime() + hours.timezoneOffsetMinutes * 60_000) / 86_400_000) + 1) * 86_400_000;
      cursor = new Date(nextLocalMidnight - hours.timezoneOffsetMinutes * 60_000);
      continue;
    }
    if (parts.minuteOfDay < hours.startMinute) {
      cursor = new Date(cursor.getTime() + (hours.startMinute - parts.minuteOfDay) * 60_000);
      continue;
    }
    if (parts.minuteOfDay >= hours.endMinute) {
      const nextLocalMidnight = (Math.floor((cursor.getTime() + hours.timezoneOffsetMinutes * 60_000) / 86_400_000) + 1) * 86_400_000;
      cursor = new Date(nextLocalMidnight - hours.timezoneOffsetMinutes * 60_000);
      continue;
    }
    const available = hours.endMinute - parts.minuteOfDay;
    const step = Math.min(available, remaining);
    cursor = new Date(cursor.getTime() + step * 60_000);
    remaining -= step;
  }
  return cursor;
}

export function workingMinutesBetween(
  start: Date,
  end: Date,
  hours: WorkHours = DEFAULT_WORK_HOURS,
  holidays: Set<string> = new Set(),
): number {
  if (end <= start) return 0;
  let cursor = new Date(start);
  let total = 0;
  let guard = 0;
  while (cursor < end) {
    if (guard++ > 100_000) break;
    const parts = localParts(cursor, hours.timezoneOffsetMinutes);
    const working =
      hours.workingDays.includes(parts.day) &&
      !holidays.has(parts.dateKey) &&
      parts.minuteOfDay >= hours.startMinute &&
      parts.minuteOfDay < hours.endMinute;
    if (!working) {
      cursor = new Date(cursor.getTime() + 60_000);
      continue;
    }
    const step = Math.min(
      hours.endMinute - parts.minuteOfDay,
      Math.ceil((end.getTime() - cursor.getTime()) / 60_000),
    );
    total += Math.max(0, step);
    cursor = new Date(cursor.getTime() + Math.max(1, step) * 60_000);
  }
  return total;
}

export function calculateSlaDeadlines(input: {
  start: Date;
  priority: Priority;
  responseMinutes?: number;
  resolutionMinutes?: number;
  holidays?: Set<string>;
  hours?: WorkHours;
}): { responseDueAt: Date; resolutionDueAt: Date } {
  const defaults = DEFAULT_SLA_MINUTES[input.priority];
  const hours = input.hours ?? DEFAULT_WORK_HOURS;
  const holidays = input.holidays ?? new Set();
  return {
    responseDueAt: addWorkingMinutes(input.start, input.responseMinutes ?? defaults.response, hours, holidays),
    resolutionDueAt: addWorkingMinutes(input.start, input.resolutionMinutes ?? defaults.resolution, hours, holidays),
  };
}

export type SlaState = "ON_TRACK" | "AT_RISK" | "BREACHED" | "PAUSED" | "MET" | "NO_SLA";

export function slaStateFor(ticket: {
  priority?: Priority;
  status?: string;
  resolutionDueAt?: Date | null;
  slaResolutionDueAt?: Date | null;
  resolvedAt?: Date | null;
  resolutionBreached?: boolean;
  onHoldAt?: Date | null;
  createdAt?: Date;
}): SlaState {
  const due = ticket.slaResolutionDueAt ?? ticket.resolutionDueAt ?? null;
  if (!due) return "NO_SLA";
  if (ticket.onHoldAt) return "PAUSED";
  if (ticket.status === "RESOLVED" || ticket.status === "CLOSED" || ticket.status === "EMPLOYEE_CONFIRMATION") {
    if (ticket.resolvedAt && ticket.resolvedAt > due) return "BREACHED";
    if (ticket.resolutionBreached) return "BREACHED";
    return "MET";
  }
  const now = Date.now();
  if (due.getTime() < now) return "BREACHED";
  const totalWindow = Math.max(due.getTime() - (ticket.createdAt?.getTime() ?? now - 24 * 3600_000), 1);
  const remaining = due.getTime() - now;
  if (remaining / totalWindow < 0.2) return "AT_RISK";
  return "ON_TRACK";
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return "—";
  const rounded = Math.max(0, Math.round(minutes));
  if (rounded < 60) return `${rounded}m`;
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  if (hours < 24) return mins ? `${hours}h ${mins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours ? `${days}d ${remHours}h` : `${days}d`;
}

export function parseWorkHoursSetting(value: unknown): WorkHours {
  if (!value || typeof value !== "object") return DEFAULT_WORK_HOURS;
  const raw = value as Record<string, unknown>;
  const [sh, sm] = String(raw.start ?? "09:00").split(":").map(Number);
  const [eh, em] = String(raw.end ?? "17:00").split(":").map(Number);
  const days = Array.isArray(raw.workingDays)
    ? raw.workingDays.filter((d): d is number => typeof d === "number" && d >= 0 && d <= 6)
    : DEFAULT_WORK_HOURS.workingDays;
  return {
    timezoneOffsetMinutes: DEFAULT_WORK_HOURS.timezoneOffsetMinutes,
    startMinute: (Number.isFinite(sh) ? sh : 9) * 60 + (Number.isFinite(sm) ? sm : 0),
    endMinute: (Number.isFinite(eh) ? eh : 17) * 60 + (Number.isFinite(em) ? em : 0),
    workingDays: days.length ? days : DEFAULT_WORK_HOURS.workingDays,
  };
}
