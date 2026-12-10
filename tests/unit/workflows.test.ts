import { describe, expect, it } from "vitest";
import { ASSET_STATUS_TRANSITIONS, TICKET_TRANSITIONS, TICKET_TRANSITION_PERMISSIONS } from "@/lib/constants";
import { assetSchema, ticketCreateSchema } from "@/lib/validation";
import { buildCsv, safeCellText } from "@/lib/export";

describe("Workflow state machines, validation & CSV export safety", () => {
  it("enforces valid ticket workflow transitions", () => {
    expect(TICKET_TRANSITIONS.SUBMITTED).toContain("ASSIGNED");
    expect(TICKET_TRANSITIONS.IN_PROGRESS).toContain("RESOLVED");
    expect(TICKET_TRANSITIONS.IN_PROGRESS).not.toContain("CLOSED");
    expect(TICKET_TRANSITIONS.EMPLOYEE_CONFIRMATION).toEqual(["CLOSED", "REOPENED"]);
    expect(TICKET_TRANSITIONS.CANCELLED).toEqual([]);
    expect(TICKET_TRANSITION_PERMISSIONS["IN_PROGRESS->RESOLVED"]).toBe("ticket.resolve");
  });

  it("prevents invalid asset status transitions from terminal DISPOSED state", () => {
    expect(ASSET_STATUS_TRANSITIONS.DISPOSED).toEqual([]);
    expect(ASSET_STATUS_TRANSITIONS.UNDER_MAINTENANCE).not.toContain("DISPOSED");
  });

  it("validates asset and ticket payloads with Zod", () => {
    expect(assetSchema.safeParse({ name: "HP LaserJet", categoryId: "cat-1" }).success).toBe(true);
    expect(assetSchema.safeParse({ name: "A", categoryId: "cat-1" }).success).toBe(false);
    expect(
      ticketCreateSchema.safeParse({
        title: "Printer offline",
        description: "The laser printer on floor 2 is showing offline.",
        categoryId: "cat-prn",
      }).success,
    ).toBe(true);
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    expect(safeCellText("=CMD()")).toBe("'=CMD()");
    expect(safeCellText("+1+1")).toBe("'+1+1");
    expect(safeCellText("-2*3")).toBe("'-2*3");
    expect(safeCellText("@SUM(A1)")).toBe("'@SUM(A1)");
    const csv = buildCsv(
      [{ key: "name", label: "Name" }],
      [{ name: "=HYPERLINK(\"http://evil.example\")" }],
    );
    expect(csv).toContain("'=HYPERLINK");
  });
});
