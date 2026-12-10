import { describe, expect, it } from "vitest";
import { hasPermission, PERMISSIONS, permissionsForRoles } from "@/lib/permissions";
import { assetScopeWhere, employeeScopeWhere, ticketScopeWhere } from "@/lib/auth/guards";
import type { SessionUser } from "@/lib/auth/session";

function makeUser(roles: SessionUser["roles"], wingId = "wing-1", empId = "emp-1"): SessionUser {
  return {
    id: "user-1",
    email: "u@example.org",
    name: "Test User",
    avatarUrl: null,
    status: "ACTIVE",
    mustChangePassword: false,
    locale: "en",
    timezone: "Asia/Dhaka",
    roles,
    permissions: [...permissionsForRoles(roles)],
    organisation: { id: "org-1", name: "Org", timezone: "Asia/Dhaka", defaultLocale: "en" },
    employee: {
      id: empId,
      employeeCode: "EMP-1",
      jobTitle: "Officer",
      wingId,
      departmentId: "dept-1",
      roomId: "room-1",
      wing: { id: wingId, name: "Wing 01", code: "W01" },
      department: { id: "dept-1", name: "Dept 1", code: "D01" },
      room: { id: "room-1", name: "Room 1", number: "101" },
    },
  };
}

describe("RBAC permissions & resource scoping", () => {
  it("denies operational mutations for MANAGEMENT and EMPLOYEE", () => {
    const mgmt = makeUser(["MANAGEMENT"]);
    expect(hasPermission(mgmt.permissions, PERMISSIONS.DASHBOARD_MANAGEMENT)).toBe(true);
    expect(hasPermission(mgmt.permissions, PERMISSIONS.ASSET_CREATE)).toBe(false);
    expect(hasPermission(mgmt.permissions, PERMISSIONS.TICKET_UPDATE)).toBe(false);
    expect(hasPermission(mgmt.permissions, PERMISSIONS.USER_MANAGE)).toBe(false);

    const emp = makeUser(["EMPLOYEE"]);
    expect(hasPermission(emp.permissions, PERMISSIONS.TICKET_CREATE)).toBe(true);
    expect(hasPermission(emp.permissions, PERMISSIONS.ASSET_CREATE)).toBe(false);
    expect(hasPermission(emp.permissions, PERMISSIONS.TICKET_COMMENT_INTERNAL)).toBe(false);
  });

  it("scopes WING_ADMIN strictly to their wing", () => {
    const wingAdmin = makeUser(["WING_ADMIN"], "wing-03");
    expect(assetScopeWhere(wingAdmin)).toEqual({ OR: [{ wingId: "wing-03" }] });
    expect(employeeScopeWhere(wingAdmin)).toEqual({ wingId: "wing-03" });
    expect(ticketScopeWhere(wingAdmin)).toEqual({
      OR: [{ wingId: "wing-03" }, { requesterId: "user-1" }, { createdById: "user-1" }],
    });
  });

  it("scopes EMPLOYEE strictly to their own assets, profile and tickets", () => {
    const emp = makeUser(["EMPLOYEE"], "wing-01", "emp-99");
    expect(assetScopeWhere(emp)).toEqual({ OR: [{ currentAssigneeId: "emp-99" }] });
    expect(employeeScopeWhere(emp)).toEqual({ id: "emp-99" });
    expect(ticketScopeWhere(emp)).toEqual({ OR: [{ requesterId: "user-1" }, { createdById: "user-1" }] });
  });
});
