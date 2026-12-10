import { describe, expect, it } from "vitest";
import {
  addWorkingMinutes,
  calculateSlaDeadlines,
  DEFAULT_WORK_HOURS,
  formatDurationMinutes,
  isWorkingMoment,
  slaStateFor,
} from "@/lib/sla";

describe("SLA calculation (Asia/Dhaka working time)", () => {
  it("detects working hours on Sun–Thu 09:00–17:00 Dhaka time", () => {
    // Thursday 2026-06-11 10:00 Dhaka = 04:00 UTC
    const thuMorning = new Date("2026-06-11T04:00:00Z");
    expect(isWorkingMoment(thuMorning, DEFAULT_WORK_HOURS, new Set())).toBe(true);

    // Friday 2026-06-12 10:00 Dhaka (weekend in Bangladesh)
    const friMorning = new Date("2026-06-12T04:00:00Z");
    expect(isWorkingMoment(friMorning, DEFAULT_WORK_HOURS, new Set())).toBe(false);
  });

  it("skips weekends and holidays when adding working minutes", () => {
    // Thursday 2026-06-11 16:30 Dhaka = 10:30 UTC (30 mins left in working day)
    const start = new Date("2026-06-11T10:30:00Z");
    // Adding 60 working minutes skips Fri/Sat and lands on Sunday 2026-06-14 09:30 Dhaka = 03:30 UTC
    const due = addWorkingMinutes(start, 60, DEFAULT_WORK_HOURS, new Set());
    expect(due.toISOString()).toBe("2026-06-14T03:30:00.000Z");

    // If Sunday 2026-06-14 is a holiday, lands on Monday 2026-06-15 09:30 Dhaka = 03:30 UTC
    const dueWithHoliday = addWorkingMinutes(start, 60, DEFAULT_WORK_HOURS, new Set(["2026-06-14"]));
    expect(dueWithHoliday.toISOString()).toBe("2026-06-15T03:30:00.000Z");
  });

  it("calculates response and resolution deadlines by priority", () => {
    const start = new Date("2026-06-14T03:00:00Z"); // Sun 09:00 Dhaka
    const critical = calculateSlaDeadlines({ start, priority: "CRITICAL" });
    expect(critical.responseDueAt.toISOString()).toBe("2026-06-14T03:15:00.000Z");
    expect(critical.resolutionDueAt.toISOString()).toBe("2026-06-14T07:00:00.000Z");
  });

  it("evaluates SLA states accurately", () => {
    expect(slaStateFor({ slaResolutionDueAt: null })).toBe("NO_SLA");
    expect(slaStateFor({ slaResolutionDueAt: new Date(Date.now() + 3600_000), onHoldAt: new Date() })).toBe("PAUSED");
    expect(
      slaStateFor({
        status: "RESOLVED",
        slaResolutionDueAt: new Date("2026-06-10T10:00:00Z"),
        resolvedAt: new Date("2026-06-10T09:00:00Z"),
      }),
    ).toBe("MET");
    expect(
      slaStateFor({
        status: "IN_PROGRESS",
        slaResolutionDueAt: new Date(Date.now() - 60_000),
      }),
    ).toBe("BREACHED");
  });

  it("formats durations cleanly", () => {
    expect(formatDurationMinutes(null)).toBe("—");
    expect(formatDurationMinutes(45)).toBe("45m");
    expect(formatDurationMinutes(150)).toBe("2h 30m");
    expect(formatDurationMinutes(1500)).toBe("1d 1h");
  });
});
