import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import type { RoleKey, UserStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { randomToken } from "./password";

const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "ictams_session";
const TTL_HOURS = Number(process.env.SESSION_TTL_HOURS || 12);

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function currentSessionHash(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return token ? hashToken(token) : null;
}

function isSecureCookie(): boolean {
  return process.env.NODE_ENV === "production" && (process.env.APP_URL?.startsWith("https://") ?? false);
}

function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  status: UserStatus;
  mustChangePassword: boolean;
  locale: string;
  timezone: string;
  roles: RoleKey[];
  permissions: string[];
  organisation: {
    id: string;
    name: string;
    timezone: string;
    defaultLocale: string;
  } | null;
  employee: {
    id: string;
    employeeCode: string;
    jobTitle: string | null;
    wingId: string;
    departmentId: string;
    roomId: string | null;
    wing: { id: string; name: string; code: string };
    department: { id: string; name: string; code: string };
    room: { id: string; name: string; number: string } | null;
  } | null;
};

export async function createSession(userId: string): Promise<string> {
  const token = randomToken(32);
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + TTL_HOURS * 60 * 60 * 1000);
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for");
  const ipAddress = forwarded?.split(",")[0]?.trim() || requestHeaders.get("x-real-ip") || "unknown";
  const userAgent = requestHeaders.get("user-agent")?.slice(0, 500) ?? null;

  await prisma.session.create({
    data: { userId, tokenHash, expiresAt, ipAddress, userAgent },
  });
  // Housekeeping: remove expired/revoked sessions for this user.
  await prisma.session.deleteMany({
    where: { userId, OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { not: null } }] },
  });

  const store = await cookies();
  store.set(COOKIE_NAME, token, sessionCookieOptions(expiresAt));
  return token;
}

export async function revokeCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) {
    await prisma.session
      .updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }
  store.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Loads the current user from the signed-in session. Wrapped in React cache so
 * multiple server components in one request share a single query.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        include: {
          roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
          employeeProfile: {
            include: {
              wing: { select: { id: true, name: true, code: true } },
              department: { select: { id: true, name: true, code: true } },
              room: { select: { id: true, name: true, number: true } },
            },
          },
        },
      },
    },
  });

  if (!session) return null;
  if (session.revokedAt || session.expiresAt.getTime() < Date.now()) return null;
  if (session.user.status !== "ACTIVE") return null;
  if (session.user.employeeProfile && !session.user.employeeProfile.isActive) return null;

  const roles = session.user.roles.map((r) => r.role.key);
  const permissions = session.user.roles.flatMap((r) => r.role.permissions.map((p) => p.permission.key));
  const organisation = await prisma.organisation.findFirst({
    select: { id: true, name: true, timezone: true, defaultLocale: true },
  });

  // Touch last-used timestamp at most once every 10 minutes.
  if (Date.now() - session.lastUsedAt.getTime() > 10 * 60 * 1000) {
    prisma.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
    prisma.user.update({ where: { id: session.userId }, data: { lastLoginAt: new Date() } }).catch(() => undefined);
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    avatarUrl: session.user.avatarUrl,
    status: session.user.status,
    mustChangePassword: session.user.mustChangePassword,
    locale: session.user.locale,
    timezone: session.user.timezone,
    roles,
    permissions: [...new Set(permissions)],
    organisation,
    employee: session.user.employeeProfile
      ? {
          id: session.user.employeeProfile.id,
          employeeCode: session.user.employeeProfile.employeeCode,
          jobTitle: session.user.employeeProfile.jobTitle,
          wingId: session.user.employeeProfile.wingId,
          departmentId: session.user.employeeProfile.departmentId,
          roomId: session.user.employeeProfile.roomId,
          wing: session.user.employeeProfile.wing,
          department: session.user.employeeProfile.department,
          room: session.user.employeeProfile.room
            ? {
                id: session.user.employeeProfile.room.id,
                name: session.user.employeeProfile.room.name,
                number: session.user.employeeProfile.room.number,
              }
            : null,
        }
      : null,
  };
});

export function isSessionCookiePresent(cookieValue: string | undefined): boolean {
  return Boolean(cookieValue && cookieValue.length > 20);
}

export { COOKIE_NAME as SESSION_COOKIE_NAME };
