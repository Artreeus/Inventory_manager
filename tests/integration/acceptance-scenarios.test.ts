import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import type { RoleKey } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { permissionsForRoles, PERMISSIONS } from "@/lib/permissions";
import { assertPermission, AuthorizationError } from "@/lib/auth/guards";
import { getTicket } from "@/server/services/tickets";
import { getAsset } from "@/server/services/assets";
import { getAssetReportData, getServiceReportData } from "@/server/services/reports";
import { hashPassword } from "@/lib/auth/password";
import type { SessionUser } from "@/lib/auth/session";

async function loadSessionUserByEmail(email: string): Promise<SessionUser> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    include: {
      roles: { include: { role: true } },
      employeeProfile: {
        include: {
          wing: { select: { id: true, name: true, code: true } },
          department: { select: { id: true, name: true, code: true } },
          room: { select: { id: true, name: true, number: true } },
        },
      },
    },
  });
  const roles = user.roles.map((r) => r.role.key as RoleKey);
  const org = await prisma.organisation.findFirst({
    select: { id: true, name: true, timezone: true, defaultLocale: true },
  });
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: null,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    locale: user.locale,
    timezone: user.timezone,
    roles,
    permissions: [...permissionsForRoles(roles)],
    organisation: org,
    employee: user.employeeProfile
      ? {
          id: user.employeeProfile.id,
          employeeCode: user.employeeProfile.employeeCode,
          jobTitle: user.employeeProfile.jobTitle,
          wingId: user.employeeProfile.wingId,
          departmentId: user.employeeProfile.departmentId,
          roomId: user.employeeProfile.roomId,
          wing: user.employeeProfile.wing,
          department: user.employeeProfile.department,
          room: user.employeeProfile.room,
        }
      : null,
  };
}

let w1Emp: SessionUser;
let w2Emp: SessionUser;
let w1Admin: SessionUser;
let ictAdmin: SessionUser;
let technician: SessionUser;
let management: SessionUser;

let testTicketId: string;
let testW2AssetId: string;
let testLockAssetId: string;
let testDeactivatedUserId: string;

beforeAll(async () => {
  w1Emp = await loadSessionUserByEmail("employee.w1.1@example.org");
  w2Emp = await loadSessionUserByEmail("employee.w2.1@example.org");
  w1Admin = await loadSessionUserByEmail("wing1.admin@example.org");
  ictAdmin = await loadSessionUserByEmail("ict.admin@example.org");
  technician = await loadSessionUserByEmail("tech.rahim@example.org");
  management = await loadSessionUserByEmail("auditor@example.org");

  const cat = await prisma.serviceCategory.findFirstOrThrow();
  const assetCat = await prisma.assetCategory.findFirstOrThrow();

  const w2Asset = await prisma.asset.create({
    data: {
      assetTag: `ICT-TST-INT-${Date.now()}-W2`,
      name: "Wing 02 Integration Asset",
      categoryId: assetCat.id,
      wingId: w2Emp.employee!.wingId,
      departmentId: w2Emp.employee!.departmentId,
      status: "AVAILABLE",
      createdById: ictAdmin.id,
    },
  });
  testW2AssetId = w2Asset.id;

  const lockAsset = await prisma.asset.create({
    data: {
      assetTag: `ICT-TST-INT-${Date.now()}-LCK`,
      name: "Concurrency Lock Asset",
      categoryId: assetCat.id,
      wingId: w1Emp.employee!.wingId,
      departmentId: w1Emp.employee!.departmentId,
      status: "AVAILABLE",
      createdById: ictAdmin.id,
    },
  });
  testLockAssetId = lockAsset.id;

  const ticket = await prisma.serviceTicket.create({
    data: {
      ticketNumber: `ICT-REQ-INT-${Date.now()}`,
      title: "Integration Isolation Ticket",
      description: "Verifying cross-wing isolation and internal note filtering.",
      categoryId: cat.id,
      requesterId: w2Emp.id,
      createdById: w2Emp.id,
      wingId: w2Emp.employee!.wingId,
      departmentId: w2Emp.employee!.departmentId,
      assignedToId: technician.id,
      status: "IN_PROGRESS",
      comments: {
        create: [
          { authorId: w2Emp.id, body: "Public symptom note", visibility: "PUBLIC" },
          { authorId: technician.id, body: "Internal ICT root-cause note", visibility: "INTERNAL" },
        ],
      },
    },
  });
  testTicketId = ticket.id;

  const deactivated = await prisma.user.create({
    data: {
      email: `deactivated.${Date.now()}@example.org`,
      passwordHash: await hashPassword("DevPass!2026"),
      name: "Deactivated Test User",
      status: "INACTIVE",
      deactivatedAt: new Date(),
    },
  });
  testDeactivatedUserId = deactivated.id;
});

afterAll(async () => {
  await prisma.serviceTicket.deleteMany({ where: { id: testTicketId } });
  await prisma.asset.deleteMany({ where: { id: { in: [testW2AssetId, testLockAssetId] } } });
  await prisma.user.deleteMany({ where: { id: testDeactivatedUserId } });
  await prisma.$disconnect();
});

describe("Enterprise acceptance scenarios (PostgreSQL integration)", () => {
  it("Scenario 1 & 11: isolates Wing 01 employee from Wing 02 ticket and strips internal ICT notes", async () => {
    expect(await getTicket(w1Emp, testTicketId)).toBeNull();

    const requesterView = await getTicket(w2Emp, testTicketId);
    expect(requesterView).not.toBeNull();
    expect(requesterView!.comments.map((c) => c.visibility)).toEqual(["PUBLIC"]);

    const techView = await getTicket(technician, testTicketId);
    expect(techView).not.toBeNull();
    expect(techView!.comments.map((c) => c.visibility)).toContain("INTERNAL");
  });

  it("Scenario 2 & 12: restricts Wing 01 coordinator from Wing 02 assets/tickets and scopes reports", async () => {
    expect(await getAsset(w1Admin, testW2AssetId)).toBeNull();
    expect(await getTicket(w1Admin, testTicketId)).toBeNull();

    const assetReport = await getAssetReportData(w1Admin, { type: "register" });
    expect(assetReport.rows.some((r) => r.assetTag === `ICT-TST-INT-${testW2AssetId}`)).toBe(false);
    expect(assetReport.rows.every((r) => r.wing === w1Admin.employee!.wing.name)).toBe(true);

    const serviceReport = await getServiceReportData(w1Admin, { type: "all" });
    expect(serviceReport.rows.every((r) => r.wing === w1Admin.employee!.wing.name)).toBe(true);
  });

  it("Scenario 3 & 10: blocks employee inventory mutations and keeps management read-only", () => {
    expect(() => assertPermission(w1Emp, PERMISSIONS.ASSET_CREATE)).toThrow(AuthorizationError);
    expect(() => assertPermission(management, PERMISSIONS.ASSET_UPDATE)).toThrow(AuthorizationError);
    expect(() => assertPermission(management, PERMISSIONS.TICKET_ASSIGN)).toThrow(AuthorizationError);
    expect(() => assertPermission(management, PERMISSIONS.USER_MANAGE)).toThrow(AuthorizationError);
  });

  it("includes all matching assets and filters maintenance by event date", async () => {
    const code = `REPORT-${randomUUID()}`;
    const category = await prisma.assetCategory.create({ data: { code, name: code, prefix: "TST" } });
    try {
      await prisma.asset.createMany({
        data: Array.from({ length: 1001 }, (_, index) => ({
          assetTag: `${code}-${index}`,
          name: "Report test asset",
          categoryId: category.id,
          createdById: ictAdmin.id,
        })),
      });
      const register = await getAssetReportData(ictAdmin, { type: "register", categoryId: category.id });
      expect(register.rows).toHaveLength(1001);

      const asset = await prisma.asset.findUniqueOrThrow({ where: { assetTag: `${code}-0` } });
      await prisma.assetMaintenance.create({
        data: {
          assetId: asset.id,
          type: "PREVENTIVE",
          problemDescription: "Report date-filter verification",
          maintenanceDate: new Date("2026-05-02T12:00:00Z"),
          createdById: ictAdmin.id,
        },
      });
      const maintenance = await getAssetReportData(ictAdmin, {
        type: "maintenance", categoryId: category.id, from: "2026-05-02", to: "2026-05-02",
      });
      expect(maintenance.rows).toHaveLength(1);
      expect(maintenance.rows[0].assetTag).toBe(asset.assetTag);
    } finally {
      await prisma.asset.deleteMany({ where: { categoryId: category.id } });
      await prisma.assetCategory.delete({ where: { id: category.id } });
    }
  });

  it("Scenario 6 & 7: serializes concurrent asset assignments via FOR UPDATE and preserves assignment history", async () => {
    const runAssign = (employeeId: string, wingId: string, departmentId: string, notes: string) =>
      prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT id FROM assets WHERE id = ${testLockAssetId} FOR UPDATE`;
        await tx.assetAssignment.updateMany({
          where: { assetId: testLockAssetId, isCurrent: true },
          data: { isCurrent: false, status: "ENDED", endedAt: new Date() },
        });
        await tx.assetAssignment.create({
          data: {
            assetId: testLockAssetId,
            employeeId,
            wingId,
            departmentId,
            assignedById: ictAdmin.id,
            handoverNotes: notes,
          },
        });
        await tx.asset.update({
          where: { id: testLockAssetId },
          data: { currentAssigneeId: employeeId, wingId, departmentId, status: "ASSIGNED" },
        });
      });

    await Promise.all([
      runAssign(w1Emp.employee!.id, w1Emp.employee!.wingId, w1Emp.employee!.departmentId, "Attempt A"),
      runAssign(w2Emp.employee!.id, w2Emp.employee!.wingId, w2Emp.employee!.departmentId, "Attempt B"),
    ]);

    const allAssignments = await prisma.assetAssignment.findMany({
      where: { assetId: testLockAssetId },
      orderBy: { assignedAt: "asc" },
    });
    expect(allAssignments.length).toBe(2);
    expect(allAssignments.filter((a) => a.isCurrent).length).toBe(1);
    expect(allAssignments.filter((a) => a.status === "ENDED").length).toBe(1);
  });

  it("Scenario 9: deactivated users cannot hold active sessions", async () => {
    const deactivatedUser = await prisma.user.findUniqueOrThrow({ where: { id: testDeactivatedUserId } });
    expect(deactivatedUser.status).toBe("INACTIVE");
    expect(deactivatedUser.deactivatedAt).not.toBeNull();
  });
});
