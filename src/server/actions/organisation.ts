"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type RoleKey } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { hashPassword, passwordIssues } from "@/lib/auth/password";
import { notifyUsers } from "@/lib/notifications";
import { failure, formToObject, success, validationError, type ActionState } from "@/lib/form";
import {
  departmentSchema,
  employeeSchema,
  employeeTransferSchema,
  roomSchema,
  wingSchema,
} from "@/lib/validation";
import { toDate } from "@/lib/format";

function prismaError(error: unknown, duplicate = "A record with this code or name already exists."): ActionState {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return failure(duplicate);
    if (error.code === "P2003") return failure("Referenced record could not be found.");
  }
  console.error("[org:action]", error);
  return failure("Could not save organisational record.");
}

export async function saveWingAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
  const id = String(formData.get("id") ?? "");
  const parsed = wingSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  let orgId = user.organisation?.id;
  if (!orgId) {
    const org = await prisma.organisation.findFirst({ select: { id: true } });
    if (!org) return failure("Organisation record is missing.");
    orgId = org.id;
  }

  try {
    await prisma.$transaction(async (tx) => {
      if (id) {
        const before = await tx.wing.findUniqueOrThrow({ where: { id } });
        const updated = await tx.wing.update({
          where: { id },
          data: {
            name: input.name,
            code: input.code.toUpperCase(),
            description: input.description ?? null,
            sortOrder: input.sortOrder ?? before.sortOrder,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            actorName: user.name,
            action: "WING_UPDATED",
            entityType: "Wing",
            entityId: id,
            summary: `Updated wing ${updated.name} (${updated.code}).`,
            before: { name: before.name, code: before.code } as never,
            after: { name: updated.name, code: updated.code } as never,
          },
        });
      } else {
        const created = await tx.wing.create({
          data: {
            organisationId: orgId,
            name: input.name,
            code: input.code.toUpperCase(),
            description: input.description ?? null,
            sortOrder: input.sortOrder ?? 10,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            actorName: user.name,
            action: "WING_CREATED",
            entityType: "Wing",
            entityId: created.id,
            summary: `Created wing ${created.name} (${created.code}).`,
            after: { name: created.name, code: created.code } as never,
          },
        });
      }
    });
  } catch (error) {
    return prismaError(error, "A wing with this name or code already exists.");
  }

  revalidatePath("/organisation/wings");
  revalidatePath("/dashboard");
  return success(id ? "Wing updated." : "Wing created.");
}

export async function toggleWingActiveAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Missing wing reference.");
  const wing = await prisma.wing.findUnique({ where: { id } });
  if (!wing) return failure("Wing not found.");
  const nextActive = !wing.isActive;
  await prisma.$transaction([
    prisma.wing.update({ where: { id }, data: { isActive: nextActive } }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: nextActive ? "WING_ACTIVATED" : "WING_DEACTIVATED",
        entityType: "Wing",
        entityId: id,
        summary: `${nextActive ? "Activated" : "Deactivated"} wing ${wing.name}.`,
      },
    }),
  ]);
  revalidatePath("/organisation/wings");
  return success(nextActive ? "Wing activated." : "Wing deactivated.");
}

export async function saveDepartmentAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
  const id = String(formData.get("id") ?? "");
  const parsed = departmentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const wing = await prisma.wing.findUnique({ where: { id: input.wingId } });
  if (!wing) return failure("Selected wing does not exist.");

  try {
    await prisma.$transaction(async (tx) => {
      if (id) {
        const before = await tx.department.findUniqueOrThrow({ where: { id } });
        const updated = await tx.department.update({
          where: { id },
          data: {
            wingId: input.wingId,
            name: input.name,
            code: input.code.toUpperCase(),
            description: input.description ?? null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            actorName: user.name,
            action: "DEPARTMENT_UPDATED",
            entityType: "Department",
            entityId: id,
            summary: `Updated department ${updated.name}.`,
            before: { name: before.name, code: before.code, wingId: before.wingId } as never,
            after: { name: updated.name, code: updated.code, wingId: updated.wingId } as never,
          },
        });
      } else {
        const created = await tx.department.create({
          data: {
            wingId: input.wingId,
            name: input.name,
            code: input.code.toUpperCase(),
            description: input.description ?? null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            actorName: user.name,
            action: "DEPARTMENT_CREATED",
            entityType: "Department",
            entityId: created.id,
            summary: `Created department ${created.name} under ${wing.name}.`,
            after: { name: created.name, code: created.code, wingId: wing.id } as never,
          },
        });
      }
    });
  } catch (error) {
    return prismaError(error, "A department with this name or code already exists in that wing.");
  }

  revalidatePath("/organisation/departments");
  revalidatePath("/organisation/wings");
  return success(id ? "Department updated." : "Department created.");
}

export async function toggleDepartmentActiveAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Missing department reference.");
  const dept = await prisma.department.findUnique({ where: { id } });
  if (!dept) return failure("Department not found.");
  const nextActive = !dept.isActive;
  await prisma.$transaction([
    prisma.department.update({ where: { id }, data: { isActive: nextActive } }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: nextActive ? "DEPARTMENT_ACTIVATED" : "DEPARTMENT_DEACTIVATED",
        entityType: "Department",
        entityId: id,
        summary: `${nextActive ? "Activated" : "Deactivated"} department ${dept.name}.`,
      },
    }),
  ]);
  revalidatePath("/organisation/departments");
  return success(nextActive ? "Department activated." : "Department deactivated.");
}

export async function saveRoomAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
  const id = String(formData.get("id") ?? "");
  const parsed = roomSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const dept = await prisma.department.findUnique({ where: { id: input.departmentId } });
  if (!dept) return failure("Selected department does not exist.");

  try {
    await prisma.$transaction(async (tx) => {
      if (id) {
        const before = await tx.room.findUniqueOrThrow({ where: { id } });
        const updated = await tx.room.update({
          where: { id },
          data: {
            departmentId: input.departmentId,
            name: input.name,
            number: input.number,
            floor: input.floor ?? null,
            building: input.building ?? null,
            capacity: input.capacity ?? null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            actorName: user.name,
            action: "ROOM_UPDATED",
            entityType: "Room",
            entityId: id,
            summary: `Updated room ${updated.number} (${updated.name}).`,
            before: { number: before.number, name: before.name } as never,
            after: { number: updated.number, name: updated.name } as never,
          },
        });
      } else {
        const created = await tx.room.create({
          data: {
            departmentId: input.departmentId,
            name: input.name,
            number: input.number,
            floor: input.floor ?? null,
            building: input.building ?? null,
            capacity: input.capacity ?? null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            actorName: user.name,
            action: "ROOM_CREATED",
            entityType: "Room",
            entityId: created.id,
            summary: `Created room ${created.number} (${created.name}) in ${dept.name}.`,
            after: { number: created.number, name: created.name, departmentId: dept.id } as never,
          },
        });
      }
    });
  } catch (error) {
    return prismaError(error, "A room with this number already exists in that department.");
  }

  revalidatePath("/organisation/rooms");
  revalidatePath("/organisation/departments");
  return success(id ? "Room updated." : "Room created.");
}

export async function toggleRoomActiveAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ORG_MANAGE);
  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Missing room reference.");
  const room = await prisma.room.findUnique({ where: { id } });
  if (!room) return failure("Room not found.");
  const nextActive = !room.isActive;
  await prisma.$transaction([
    prisma.room.update({ where: { id }, data: { isActive: nextActive } }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: nextActive ? "ROOM_ACTIVATED" : "ROOM_DEACTIVATED",
        entityType: "Room",
        entityId: id,
        summary: `${nextActive ? "Activated" : "Deactivated"} room ${room.number}.`,
      },
    }),
  ]);
  revalidatePath("/organisation/rooms");
  return success(nextActive ? "Room activated." : "Room deactivated.");
}

async function validatePlacement(wingId: string, departmentId: string, roomId?: string | null) {
  const dept = await prisma.department.findUnique({ where: { id: departmentId }, select: { id: true, wingId: true } });
  if (!dept || dept.wingId !== wingId) return "Selected department does not belong to the chosen wing.";
  if (roomId) {
    const room = await prisma.room.findUnique({ where: { id: roomId }, select: { id: true, departmentId: true } });
    if (!room || room.departmentId !== departmentId) return "Selected room does not belong to the chosen department.";
  }
  return null;
}

const PRIVILEGED_ROLES: readonly RoleKey[] = ["SUPER_ADMIN", "ICT_ADMIN"];

export async function createEmployeeAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.EMPLOYEE_MANAGE);
  const parsed = employeeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const canAssignAdminRoles = hasPermission(user.permissions, [PERMISSIONS.USER_MANAGE, PERMISSIONS.ROLE_MANAGE]);
  if (!canAssignAdminRoles && input.roleKeys.some((role) => PRIVILEGED_ROLES.includes(role as RoleKey))) {
    return failure("Only user administrators can assign administrator roles.");
  }

  if (!input.password) return { ok: false, message: "Temporary password is required.", fieldErrors: { password: ["Temporary password is required."] } };
  const issues = passwordIssues(input.password);
  if (issues.length) return { ok: false, message: issues.join(" "), fieldErrors: { password: issues } };

  const placementError = await validatePlacement(input.wingId, input.departmentId, input.roomId);
  if (placementError) return failure(placementError);

  const roles = await prisma.role.findMany({ where: { key: { in: input.roleKeys as RoleKey[] } } });
  if (roles.length === 0) return failure("Select at least one valid role.");

  const passwordHash = await hashPassword(input.password);
  try {
    await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          name: input.name,
          email: input.email.toLowerCase(),
          passwordHash,
          phone: input.phone ?? null,
          status: input.status,
          mustChangePassword: true,
          roles: {
            create: roles.map((role) => ({ roleId: role.id, assignedById: user.id })),
          },
          notificationPreference: { create: { inAppEnabled: true, emailEnabled: false } },
        },
      });
      const profile = await tx.employeeProfile.create({
        data: {
          userId: createdUser.id,
          employeeCode: input.employeeCode.toUpperCase(),
          wingId: input.wingId,
          departmentId: input.departmentId,
          roomId: input.roomId ?? null,
          jobTitle: input.jobTitle ?? null,
          phone: input.phone ?? null,
          joinDate: toDate(input.joinDate),
          isActive: input.status === "ACTIVE",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "EMPLOYEE_CREATED",
          entityType: "EmployeeProfile",
          entityId: profile.id,
          summary: `Registered employee ${createdUser.name} (${profile.employeeCode}).`,
          after: {
            email: createdUser.email,
            employeeCode: profile.employeeCode,
            wingId: profile.wingId,
            departmentId: profile.departmentId,
            roles: input.roleKeys,
          } as never,
        },
      });
    });
  } catch (error) {
    return prismaError(error, "An account with this email or employee ID already exists.");
  }

  revalidatePath("/employees");
  revalidatePath("/users");
  return success("Employee account created.");
}

export async function updateEmployeeAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.EMPLOYEE_MANAGE);
  const employeeId = String(formData.get("employeeId") ?? "");
  if (!employeeId) return failure("Missing employee reference.");
  const parsed = employeeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const existing = await prisma.employeeProfile.findUnique({
    where: { id: employeeId },
    include: { user: { include: { roles: { include: { role: { select: { key: true } } } } } } },
  });
  if (!existing) return failure("Employee not found.");

  if (existing.userId === user.id && input.status !== "ACTIVE") {
    return failure("You cannot deactivate your own account.");
  }

  const canAssignAdminRoles = hasPermission(user.permissions, [PERMISSIONS.USER_MANAGE, PERMISSIONS.ROLE_MANAGE]);
  const existingRoleKeys = existing.user.roles.map((r) => r.role.key);
  if (!canAssignAdminRoles) {
    if (existingRoleKeys.includes("SUPER_ADMIN")) {
      return failure("Only user administrators can modify Super Administrator accounts.");
    }
    const existingAdminRoles = new Set(existingRoleKeys.filter((r) => PRIVILEGED_ROLES.includes(r)));
    const nextAdminRoles = new Set((input.roleKeys as RoleKey[]).filter((r) => PRIVILEGED_ROLES.includes(r)));
    const adminRolesChanged =
      existingAdminRoles.size !== nextAdminRoles.size ||
      [...existingAdminRoles].some((r) => !nextAdminRoles.has(r));
    if (adminRolesChanged) {
      return failure("Only user administrators can assign or revoke administrator roles.");
    }
  }

  const placementError = await validatePlacement(input.wingId, input.departmentId, input.roomId);
  if (placementError) return failure(placementError);

  const roles = await prisma.role.findMany({ where: { key: { in: input.roleKeys as RoleKey[] } } });
  if (roles.length === 0) return failure("Select at least one valid role.");

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          name: input.name,
          email: input.email.toLowerCase(),
          phone: input.phone ?? null,
          status: input.status,
          deactivatedAt: input.status === "ACTIVE" ? null : existing.user.deactivatedAt ?? new Date(),
        },
      });
      await tx.userRole.deleteMany({ where: { userId: existing.userId } });
      await tx.userRole.createMany({
        data: roles.map((role) => ({ userId: existing.userId, roleId: role.id, assignedById: user.id })),
      });
      await tx.employeeProfile.update({
        where: { id: employeeId },
        data: {
          employeeCode: input.employeeCode.toUpperCase(),
          wingId: input.wingId,
          departmentId: input.departmentId,
          roomId: input.roomId ?? null,
          jobTitle: input.jobTitle ?? null,
          phone: input.phone ?? null,
          joinDate: toDate(input.joinDate),
          isActive: input.status === "ACTIVE",
        },
      });
      if (input.status !== "ACTIVE") {
        await tx.session.updateMany({ where: { userId: existing.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "EMPLOYEE_UPDATED",
          entityType: "EmployeeProfile",
          entityId: employeeId,
          summary: `Updated employee ${input.name} (${input.employeeCode}).`,
          before: { wingId: existing.wingId, departmentId: existing.departmentId, status: existing.user.status } as never,
          after: { wingId: input.wingId, departmentId: input.departmentId, status: input.status } as never,
        },
      });
    });
  } catch (error) {
    return prismaError(error, "Email or employee ID is already used by another account.");
  }

  revalidatePath("/employees");
  revalidatePath(`/employees/${employeeId}`);
  return success("Employee record updated.");
}

export async function transferEmployeeAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.EMPLOYEE_MANAGE);
  const parsed = employeeTransferSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const employee = await prisma.employeeProfile.findUnique({
    where: { id: input.employeeId },
    include: { user: { select: { id: true, name: true } }, wing: { select: { name: true } }, department: { select: { name: true } } },
  });
  if (!employee) return failure("Employee not found.");

  const placementError = await validatePlacement(input.toWingId, input.toDepartmentId, input.toRoomId);
  if (placementError) return failure(placementError);

  const [destWing, destDept] = await Promise.all([
    prisma.wing.findUniqueOrThrow({ where: { id: input.toWingId }, select: { name: true } }),
    prisma.department.findUniqueOrThrow({ where: { id: input.toDepartmentId }, select: { name: true } }),
  ]);

  const effectiveDate = toDate(input.effectiveDate) ?? new Date();
  const now = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      await tx.employeeTransfer.create({
        data: {
          employeeId: employee.id,
          fromWingId: employee.wingId,
          toWingId: input.toWingId,
          fromDepartmentId: employee.departmentId,
          toDepartmentId: input.toDepartmentId,
          fromRoomId: employee.roomId,
          toRoomId: input.toRoomId ?? null,
          reason: input.reason,
          effectiveDate,
          status: "COMPLETED",
          requestedById: user.id,
          approvedById: user.id,
          approvedAt: now,
          completedAt: now,
        },
      });
      await tx.employeeProfile.update({
        where: { id: employee.id },
        data: {
          wingId: input.toWingId,
          departmentId: input.toDepartmentId,
          roomId: input.toRoomId ?? null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "EMPLOYEE_TRANSFERRED",
          entityType: "EmployeeProfile",
          entityId: employee.id,
          summary: `Transferred ${employee.user.name} from ${employee.wing.name} / ${employee.department.name} to ${destWing.name} / ${destDept.name}.`,
          before: { wingId: employee.wingId, departmentId: employee.departmentId, roomId: employee.roomId } as never,
          after: { wingId: input.toWingId, departmentId: input.toDepartmentId, roomId: input.toRoomId ?? null } as never,
          metadata: { reason: input.reason } as never,
        },
      });
    });
  } catch (error) {
    return prismaError(error);
  }

  await notifyUsers({
    userIds: [employee.userId],
    type: "SYSTEM",
    title: "Organisational placement updated",
    body: `Your placement has been transferred to ${destWing.name} · ${destDept.name}.`,
    href: "/profile",
    category: "ORGANISATION",
    organisationId: user.organisation?.id,
  });

  revalidatePath("/employees");
  revalidatePath(`/employees/${employee.id}`);
  return success("Employee transferred and history recorded.");
}
