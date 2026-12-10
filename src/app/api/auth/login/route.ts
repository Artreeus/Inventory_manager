import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { ApiError, assertSameOrigin, handleApiError, ok, parseJson } from "@/lib/api";
import { loginSchema } from "@/lib/validation";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { clientIpFromHeaders, rateLimit } from "@/lib/rate-limit";
import { writeAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const input = await parseJson(request, loginSchema);
    const h = await headers();
    const ip = clientIpFromHeaders(h);
    const userAgent = h.get("user-agent")?.slice(0, 500) ?? undefined;

    const ipLimit = rateLimit(`api-login:ip:${ip}`, 15, 15 * 60 * 1000);
    const emailLimit = rateLimit(`api-login:email:${input.email.toLowerCase()}`, 8, 15 * 60 * 1000);
    if (!ipLimit.ok || !emailLimit.ok) {
      throw new ApiError(429, "RATE_LIMITED", "Too many login attempts. Try again later.");
    }

    const user = await prisma.user.findUnique({
      where: { email: input.email.toLowerCase() },
      include: { roles: { include: { role: true } }, employeeProfile: true },
    });
    if (!user) {
      await prisma.loginAttempt.create({
        data: { email: input.email, ipAddress: ip, userAgent, success: false, reason: "UNKNOWN_ACCOUNT" },
      });
      throw new ApiError(401, "INVALID_CREDENTIALS", "The email address or password is incorrect.");
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new ApiError(423, "ACCOUNT_LOCKED", "Account is temporarily locked after failed attempts.");
    }
    if (user.status !== "ACTIVE" || (user.employeeProfile && !user.employeeProfile.isActive)) {
      throw new ApiError(403, "ACCOUNT_INACTIVE", "This account is not active.");
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const lock = attempts >= 5;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,
          lockedUntil: lock ? new Date(Date.now() + 15 * 60_000) : null,
        },
      });
      await prisma.loginAttempt.create({
        data: { email: input.email, userId: user.id, ipAddress: ip, userAgent, success: false, reason: lock ? "LOCKED" : "BAD_PASSWORD" },
      });
      throw new ApiError(401, "INVALID_CREDENTIALS", "The email address or password is incorrect.");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await prisma.loginAttempt.create({ data: { email: input.email, userId: user.id, ipAddress: ip, userAgent, success: true } });
    await createSession(user.id);
    await writeAudit({
      actorId: user.id,
      actorName: user.name,
      action: "LOGIN_SUCCESS",
      entityType: "Auth",
      entityId: user.id,
      summary: "Successful API sign-in",
      metadata: { ip },
    });

    return ok({
      id: user.id,
      email: user.email,
      name: user.name,
      mustChangePassword: user.mustChangePassword,
      roles: user.roles.map((r) => r.role.key),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
