"use server";

import { revalidatePath } from "next/cache";
import { Prisma, type RoleKey } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow, requireUserOrThrow } from "@/lib/auth/guards";
import { ALL_PERMISSIONS, PERMISSIONS } from "@/lib/permissions";
import { hashPassword, passwordIssues } from "@/lib/auth/password";
import { issueResetToken } from "@/lib/auth/reset-token";
import { revokeAllUserSessions } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { deploymentUploadLimitMb } from "@/lib/upload-limits";
import { failure, formToObject, success, validationError, type ActionState } from "@/lib/form";
import {
  holidaySchema,
  notificationPreferenceSchema,
  organisationSettingsSchema,
  rolePermissionsSchema,
  slaSchema,
  userCreateSchema,
  userUpdateSchema,
} from "@/lib/validation";

export async function markNotificationReadAction(formData: FormData): Promise<ActionState> {
  const user = await requireUserOrThrow();
  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Missing notification ID.");
  await prisma.notification.updateMany({
    where: { id, userId: user.id, readAt: null, channel: { not: "EMAIL" } },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return success("Marked as read.");
}

export async function updateNotificationPreferenceAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUserOrThrow();
  const parsed = notificationPreferenceSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  await prisma.notificationPreference.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      inAppEnabled: parsed.data.inAppEnabled,
      emailEnabled: parsed.data.emailEnabled,
    },
    update: {
      inAppEnabled: parsed.data.inAppEnabled,
      emailEnabled: parsed.data.emailEnabled,
    },
  });
  revalidatePath("/notifications");
  return success("Notification preferences saved.");
}

export async function createUserAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow(PERMISSIONS.USER_MANAGE);
  const parsed = userCreateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const issues = passwordIssues(input.password);
  if (issues.length) return { ok: false, message: issues.join(" "), fieldErrors: { password: issues } };

  const roles = await prisma.role.findMany({ where: { key: { in: input.roleKeys as RoleKey[] } } });
  if (!roles.length) return failure("Select at least one valid role.");

  const passwordHash = await hashPassword(input.password);
  try {
    await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: input.name,
          email: input.email.toLowerCase(),
          passwordHash,
          status: input.status,
          mustChangePassword: true,
          roles: { create: roles.map((r) => ({ roleId: r.id, assignedById: actor.id })) },
          notificationPreference: { create: { inAppEnabled: true, emailEnabled: false } },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          action: "USER_CREATED",
          entityType: "User",
          entityId: created.id,
          summary: `Created user ${created.email}.`,
          after: { email: created.email, status: created.status, roles: input.roleKeys } as never,
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return failure("A user with this email address already exists.");
    }
    console.error("[admin:createUser]", error);
    return failure("Could not create user account.");
  }

  revalidatePath("/users");
  return success("User account created.");
}

export async function updateUserAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow(PERMISSIONS.USER_MANAGE);
  const targetId = String(formData.get("userId") ?? "");
  if (!targetId) return failure("Missing user ID.");
  const parsed = userUpdateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  if (targetId === actor.id && input.status !== "ACTIVE") {
    return failure("You cannot deactivate your own account.");
  }

  const existing = await prisma.user.findUnique({
    where: { id: targetId },
    include: { roles: { include: { role: true } } },
  });
  if (!existing) return failure("User not found.");

  const roles = await prisma.role.findMany({ where: { key: { in: input.roleKeys as RoleKey[] } } });
  if (!roles.length) return failure("Select at least one valid role.");

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: targetId },
        data: {
          name: input.name,
          email: input.email.toLowerCase(),
          status: input.status,
          deactivatedAt: input.status === "ACTIVE" ? null : existing.deactivatedAt ?? new Date(),
        },
      });
      await tx.userRole.deleteMany({ where: { userId: targetId } });
      await tx.userRole.createMany({
        data: roles.map((r) => ({ userId: targetId, roleId: r.id, assignedById: actor.id })),
      });
      if (input.status !== "ACTIVE") {
        await tx.session.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          actorName: actor.name,
          action: "USER_UPDATED",
          entityType: "User",
          entityId: targetId,
          summary: `Updated user ${input.email}.`,
          before: { status: existing.status, roles: existing.roles.map((r) => r.role.key) } as never,
          after: { status: input.status, roles: input.roleKeys } as never,
        },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return failure("Email address is already in use.");
    }
    return failure("Could not update user account.");
  }

  revalidatePath("/users");
  return success("User account updated.");
}

export async function toggleUserStatusAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow(PERMISSIONS.USER_MANAGE);
  const targetId = String(formData.get("userId") ?? "");
  const nextStatus = String(formData.get("status") ?? "");
  if (!targetId || !["ACTIVE", "INACTIVE", "SUSPENDED"].includes(nextStatus)) {
    return failure("Invalid user status request.");
  }
  if (targetId === actor.id && nextStatus !== "ACTIVE") {
    return failure("You cannot deactivate your own account.");
  }

  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) return failure("User not found.");

  await prisma.$transaction([
    prisma.user.update({
      where: { id: targetId },
      data: {
        status: nextStatus as never,
        deactivatedAt: nextStatus === "ACTIVE" ? null : new Date(),
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: nextStatus === "ACTIVE" ? "USER_ACTIVATED" : "USER_DEACTIVATED",
        entityType: "User",
        entityId: targetId,
        summary: `${nextStatus === "ACTIVE" ? "Activated" : "Deactivated"} ${target.email}.`,
      },
    }),
  ]);

  if (nextStatus !== "ACTIVE") {
    await revokeAllUserSessions(targetId);
  }

  revalidatePath("/users");
  return success(nextStatus === "ACTIVE" ? "User activated." : "User deactivated and all sessions revoked.");
}

export async function adminSendPasswordResetAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow(PERMISSIONS.USER_MANAGE);
  const targetId = String(formData.get("userId") ?? "");
  if (!targetId) return failure("Missing user ID.");
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target || target.status !== "ACTIVE") return failure("Password reset can only be sent to active users.");

  const token = await issueResetToken(target.id);
  const link = `${process.env.APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;
  const delivery = await sendEmail({
    to: target.email,
    subject: "Reset your ICT-AMS password",
    text: `Hello ${target.name},\n\nAn administrator triggered a password reset for your account. Use this link within 30 minutes:\n${link}`,
  });
  if (!delivery.sent) return failure("The reset email could not be delivered. Check the SMTP configuration and try again.");
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorName: actor.name,
      action: "ADMIN_PASSWORD_RESET_SENT",
      entityType: "User",
      entityId: target.id,
      summary: `Sent password reset link to ${target.email}.`,
    },
  });

  return success("Password reset link sent.");
}

export async function updateRolePermissionsAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow(PERMISSIONS.ROLE_MANAGE);
  const parsed = rolePermissionsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  const validKeys = new Set<string>(ALL_PERMISSIONS);
  const requested = [...new Set(parsed.data.permissions.filter((p) => validKeys.has(p)))];
  if (parsed.data.roleKey === "SUPER_ADMIN") {
    for (const essential of [PERMISSIONS.ROLE_MANAGE, PERMISSIONS.USER_MANAGE, PERMISSIONS.SETTINGS_MANAGE, PERMISSIONS.AUDIT_READ]) {
      if (!requested.includes(essential)) requested.push(essential);
    }
  }

  const role = await prisma.role.findUnique({
    where: { key: parsed.data.roleKey },
    include: { permissions: { include: { permission: { select: { key: true } } } } },
  });
  if (!role) return failure("Role not found.");

  const perms = await prisma.permission.findMany({ where: { key: { in: requested } } });
  const before = role.permissions.map((p) => p.permission.key);

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (perms.length) {
      await tx.rolePermission.createMany({
        data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: "ROLE_PERMISSIONS_UPDATED",
        entityType: "Role",
        entityId: role.id,
        summary: `Updated permissions for ${role.name} (${perms.length} assigned).`,
        before: before as never,
        after: perms.map((p) => p.key) as never,
      },
    });
  });

  revalidatePath("/roles");
  revalidatePath("/", "layout");
  return success("Role permissions updated.");
}

export async function updateOrganisationSettingsAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const actor = await requirePermissionOrThrow(PERMISSIONS.SETTINGS_MANAGE);
  const parsed = organisationSettingsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;
  const uploadCeilingMb = deploymentUploadLimitMb();
  if (input.maxUploadMb > uploadCeilingMb) return failure(`The deployment limits attachments to ${uploadCeilingMb} MB.`);

  const org = await prisma.organisation.findFirst();
  if (!org) return failure("Organisation record missing.");

  await prisma.$transaction(async (tx) => {
    await tx.organisation.update({
      where: { id: org.id },
      data: {
        name: input.name,
        legalName: input.legalName ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        address: input.address ?? null,
        timezone: input.timezone,
        defaultLocale: input.defaultLocale,
      },
    });

    const entries: { key: string; value: Prisma.InputJsonValue }[] = [
      { key: "asset_prefix", value: { prefix: input.assetPrefix.toUpperCase() } },
      { key: "ticket_prefix", value: { prefix: input.ticketPrefix.toUpperCase() } },
      { key: "working_hours", value: { start: input.workingHoursStart, end: input.workingHoursEnd, workingDays: input.workingDays } },
      { key: "upload_limits", value: { maxUploadMb: input.maxUploadMb } },
      { key: "auto_close_days", value: { days: input.autoCloseDays } },
    ];

    for (const entry of entries) {
      await tx.systemSetting.upsert({
        where: { key: entry.key },
        create: { organisationId: org.id, key: entry.key, value: entry.value, updatedById: actor.id },
        update: { value: entry.value, updatedById: actor.id },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: "SETTINGS_UPDATED",
        entityType: "SystemSetting",
        entityId: org.id,
        summary: "Updated organisation and system settings.",
      },
    });
  });

  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return success("Settings saved.");
}

export async function updateSlaPolicyAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow([PERMISSIONS.SLA_MANAGE, PERMISSIONS.SETTINGS_MANAGE]);
  const parsed = slaSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  await prisma.$transaction(async (tx) => {
    await tx.sLAConfiguration.upsert({
      where: { priority: input.priority },
      create: {
        priority: input.priority,
        responseMinutes: input.responseMinutes,
        resolutionMinutes: input.resolutionMinutes,
        workingHoursOnly: input.workingHoursOnly,
        isActive: input.isActive,
      },
      update: {
        responseMinutes: input.responseMinutes,
        resolutionMinutes: input.resolutionMinutes,
        workingHoursOnly: input.workingHoursOnly,
        isActive: input.isActive,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: "SLA_POLICY_UPDATED",
        entityType: "SLAConfiguration",
        entityId: input.priority,
        summary: `Updated SLA policy for ${input.priority} priority.`,
        after: input as never,
      },
    });
  });

  revalidatePath("/settings");
  return success("SLA policy updated.");
}

export async function addHolidayAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow([PERMISSIONS.SLA_MANAGE, PERMISSIONS.SETTINGS_MANAGE]);
  const parsed = holidaySchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const org = await prisma.organisation.findFirst();
  if (!org) return failure("Organisation record missing.");

  await prisma.$transaction(async (tx) => {
    const holiday = await tx.holiday.create({
      data: {
        organisationId: org.id,
        name: parsed.data.name,
        date: new Date(parsed.data.date),
        recurring: parsed.data.recurring,
        description: parsed.data.description ?? null,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: "HOLIDAY_ADDED",
        entityType: "Holiday",
        entityId: holiday.id,
        summary: `Added holiday ${holiday.name}.`,
      },
    });
  });

  revalidatePath("/settings");
  return success("Holiday added.");
}

export async function deleteHolidayAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const actor = await requirePermissionOrThrow([PERMISSIONS.SLA_MANAGE, PERMISSIONS.SETTINGS_MANAGE]);
  const id = String(formData.get("id") ?? "");
  if (!id) return failure("Missing holiday ID.");
  const holiday = await prisma.holiday.findUnique({ where: { id } });
  if (!holiday) return failure("Holiday not found.");

  await prisma.$transaction([
    prisma.holiday.delete({ where: { id } }),
    prisma.auditLog.create({
      data: {
        actorId: actor.id,
        actorName: actor.name,
        action: "HOLIDAY_REMOVED",
        entityType: "Holiday",
        entityId: id,
        summary: `Removed holiday ${holiday.name}.`,
      },
    }),
  ]);
  revalidatePath("/settings");
  return success("Holiday removed.");
}
