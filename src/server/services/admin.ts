import { endOfDayUtc, toDate } from "@/lib/format";
import { pageFrom } from "@/lib/pagination";
import { RoleKey, UserStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth/session";
import { PERMISSION_GROUPS, ROLE_DEFINITIONS, ROLE_PERMISSIONS } from "@/lib/permissions";
import { DEFAULT_SLA_MINUTES } from "@/lib/sla";
import { deploymentUploadLimitMb } from "@/lib/upload-limits";

export async function listNotifications(user: SessionUser, params: { unread?: string; page?: string }) {
  const { page, pageSize } = pageFrom(params.page);
  const where: Prisma.NotificationWhereInput = { userId: user.id, channel: { not: "EMAIL" } };
  if (params.unread === "true") where.readAt = null;

  const [items, total, unreadCount, preference] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { ...where, readAt: null } }),
    prisma.notificationPreference.findUnique({ where: { userId: user.id } }),
  ]);

  return {
    items,
    total,
    unreadCount,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    preference: preference ?? { inAppEnabled: true, emailEnabled: false, digestFrequency: "INSTANT" },
    smtpConfigured: Boolean(process.env.SMTP_HOST?.trim()),
  };
}

export async function listAuditLogs(params: {
  q?: string;
  action?: string;
  entityType?: string;
  from?: string;
  to?: string;
  page?: string;
}) {
  const { page, pageSize } = pageFrom(params.page, undefined, 25);
  const filters: Prisma.AuditLogWhereInput[] = [];

  if (params.action) filters.push({ action: params.action });
  if (params.entityType) filters.push({ entityType: params.entityType });
  const from = toDate(params.from);
  const to = toDate(params.to);
  if (from) filters.push({ createdAt: { gte: from } });
  if (to) filters.push({ createdAt: { lte: endOfDayUtc(to) } });
  if (params.q?.trim()) {
    const q = params.q.trim();
    filters.push({
      OR: [
        { actorName: { contains: q, mode: "insensitive" } },
        { action: { contains: q, mode: "insensitive" } },
        { entityType: { contains: q, mode: "insensitive" } },
        { entityId: { contains: q, mode: "insensitive" } },
        { summary: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const where: Prisma.AuditLogWhereInput = filters.length ? { AND: filters } : {};

  const [items, total, actionGroups, entityGroups] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { actor: { select: { email: true } } },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.groupBy({ by: ["action"], _count: { _all: true }, orderBy: { action: "asc" } }),
    prisma.auditLog.groupBy({ by: ["entityType"], _count: { _all: true }, orderBy: { entityType: "asc" } }),
  ]);

  return {
    items,
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    actions: actionGroups.map((a) => a.action),
    entityTypes: entityGroups.map((e) => e.entityType),
  };
}

export async function listUsers(params: { q?: string; status?: string; role?: string; page?: string }) {
  const { page, pageSize } = pageFrom(params.page);
  const filters: Prisma.UserWhereInput[] = [];
  if (params.status && Object.values(UserStatus).includes(params.status as UserStatus)) filters.push({ status: params.status as UserStatus });
  if (params.role && Object.values(RoleKey).includes(params.role as RoleKey)) filters.push({ roles: { some: { role: { key: params.role as RoleKey } } } });
  if (params.q?.trim()) {
    const q = params.q.trim();
    filters.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  const where: Prisma.UserWhereInput = filters.length ? { AND: filters } : {};

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ status: "asc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        roles: { include: { role: { select: { key: true, name: true } } } },
        employeeProfile: { select: { id: true, employeeCode: true, wing: { select: { name: true } } } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listRolesWithPermissions() {
  const roles = await prisma.role.findMany({
    include: {
      permissions: { include: { permission: { select: { key: true } } } },
      _count: { select: { users: true } },
    },
  });

  return ROLE_DEFINITIONS.map((def) => {
    const dbRole = roles.find((r) => r.key === def.key);
    const activeKeys = dbRole
      ? dbRole.permissions.map((p) => p.permission.key)
      : ROLE_PERMISSIONS[def.key];
    return {
      key: def.key,
      name: dbRole?.name ?? def.name,
      description: dbRole?.description ?? def.description,
      isSystem: dbRole?.isSystem ?? true,
      userCount: dbRole?._count.users ?? 0,
      permissionKeys: [...new Set(activeKeys)],
    };
  });
}

export async function getSystemSettingsData() {
  const [organisation, settings, slaRows, holidays] = await Promise.all([
    prisma.organisation.findFirst(),
    prisma.systemSetting.findMany(),
    prisma.sLAConfiguration.findMany({ orderBy: { priority: "asc" } }),
    prisma.holiday.findMany({ orderBy: { date: "asc" } }),
  ]);

  const settingMap = new Map(settings.map((s) => [s.key, s.value as Record<string, unknown>]));
  const assetPrefix = String(settingMap.get("asset_prefix")?.prefix ?? "ICT");
  const ticketPrefix = String(settingMap.get("ticket_prefix")?.prefix ?? "ICT-REQ");
  const workingHours = settingMap.get("working_hours") ?? { start: "09:00", end: "17:00", workingDays: [0, 1, 2, 3, 4] };
  const configuredUploadMb = settingMap.get("upload_limits")?.maxUploadMb;
  const uploadCeilingMb = deploymentUploadLimitMb();
  const autoCloseDays = Number(settingMap.get("auto_close_days")?.days ?? 7);

  const slaPolicies = (["CRITICAL", "HIGH", "NORMAL", "LOW"] as const).map((priority) => {
    const existing = slaRows.find((r) => r.priority === priority);
    return {
      priority,
      responseMinutes: existing?.responseMinutes ?? DEFAULT_SLA_MINUTES[priority].response,
      resolutionMinutes: existing?.resolutionMinutes ?? DEFAULT_SLA_MINUTES[priority].resolution,
      workingHoursOnly: existing?.workingHoursOnly ?? true,
      isActive: existing?.isActive ?? true,
    };
  });

  return {
    organisation,
    assetPrefix,
    ticketPrefix,
    workingHours: {
      start: String(workingHours.start ?? "09:00"),
      end: String(workingHours.end ?? "17:00"),
      workingDays: Array.isArray(workingHours.workingDays) ? (workingHours.workingDays as number[]) : [0, 1, 2, 3, 4],
    },
    maxUploadMb: typeof configuredUploadMb === "number" && Number.isInteger(configuredUploadMb) && configuredUploadMb > 0
      ? Math.min(configuredUploadMb, uploadCeilingMb)
      : uploadCeilingMb,
    uploadCeilingMb,
    autoCloseDays,
    slaPolicies,
    holidays,
    smtpConfigured: Boolean(process.env.SMTP_HOST?.trim()),
    permissionGroups: PERMISSION_GROUPS,
  };
}

export async function getUserProfileData(userId: string) {
  const [user, sessions] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        locale: true,
        timezone: true,
        lastLoginAt: true,
        createdAt: true,
        roles: { include: { role: { select: { key: true, name: true } } } },
        employeeProfile: {
          include: {
            wing: { select: { name: true, code: true } },
            department: { select: { name: true, code: true } },
            room: { select: { number: true, name: true } },
          },
        },
      },
    }),
    prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: "desc" },
      select: { id: true, ipAddress: true, userAgent: true, createdAt: true, lastUsedAt: true, expiresAt: true },
    }),
  ]);
  return { user, sessions };
}
