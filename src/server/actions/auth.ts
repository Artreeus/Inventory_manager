"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { homeForRoles } from "@/lib/permissions";
import { hashPassword, passwordIssues, verifyPassword } from "@/lib/auth/password";
import { issueResetToken } from "@/lib/auth/reset-token";
import {
  createSession,
  currentSessionHash,
  hashToken,
  revokeAllUserSessions,
  revokeCurrentSession,
} from "@/lib/auth/session";
import { requireUserOrThrow } from "@/lib/auth/guards";
import { failure, formToObject, success, validationError, type ActionState } from "@/lib/form";
import { loginSchema, changePasswordSchema, forgotPasswordSchema, resetPasswordSchema } from "@/lib/validation";
import { LOCALE_COOKIE, LOCALES, type Locale } from "@/lib/constants";
import { clientIpFromHeaders, rateLimit } from "@/lib/rate-limit";
import { writeAudit } from "@/lib/audit";
import { sendEmail } from "@/lib/email";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

function safeNext(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /\s/.test(value)) return null;
  const base = new URL("http://localhost");
  const destination = new URL(value, base);
  if (destination.origin !== base.origin) return null;
  const { pathname } = destination;
  if (pathname.startsWith("//")) return null;
  if (pathname === "/api" || pathname.startsWith("/api/")) return null;
  if (["/login", "/forgot-password", "/reset-password", "/forbidden"].includes(pathname)) return null;
  return destination.pathname + destination.search + destination.hash;
}

export async function loginAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const t = await getTranslations("auth");
  const parsed = loginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  const h = await headers();
  const ip = clientIpFromHeaders(h);
  const userAgent = h.get("user-agent")?.slice(0, 500) ?? undefined;
  const { email, password } = parsed.data;

  const ipLimit = rateLimit(`login:ip:${ip}`, 12, 15 * 60 * 1000);
  const emailLimit = rateLimit(`login:email:${email.toLowerCase()}`, 8, 15 * 60 * 1000);
  if (!ipLimit.ok || !emailLimit.ok) {
    await prisma.loginAttempt.create({ data: { email, ipAddress: ip, userAgent, success: false, reason: "RATE_LIMITED" } });
    return failure(t("rateLimited"));
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { roles: { include: { role: true } }, employeeProfile: true },
  });

  if (!user) {
    await prisma.loginAttempt.create({ data: { email, ipAddress: ip, userAgent, success: false, reason: "UNKNOWN_ACCOUNT" } });
    await writeAudit({ action: "LOGIN_FAILED", entityType: "Auth", summary: `Failed sign-in for ${email}`, metadata: { email, reason: "UNKNOWN_ACCOUNT" } });
    // Constant-ish delay blurs account enumeration.
    await new Promise((resolve) => setTimeout(resolve, 350));
    return failure(t("invalidCredentials"));
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    await prisma.loginAttempt.create({ data: { email, userId: user.id, ipAddress: ip, userAgent, success: false, reason: "LOCKED" } });
    return failure(t("accountLocked"));
  }

  if (user.status !== "ACTIVE" || (user.employeeProfile && !user.employeeProfile.isActive)) {
    await prisma.loginAttempt.create({ data: { email, userId: user.id, ipAddress: ip, userAgent, success: false, reason: "INACTIVE" } });
    await writeAudit({ actorId: user.id, actorName: user.name, action: "LOGIN_BLOCKED", entityType: "Auth", summary: "Sign-in blocked for inactive account" });
    return failure(t("accountInactive"));
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    const lock = attempts >= MAX_FAILED_ATTEMPTS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
      },
    });
    await prisma.loginAttempt.create({
      data: { email, userId: user.id, ipAddress: ip, userAgent, success: false, reason: lock ? "LOCKED" : "BAD_PASSWORD" },
    });
    await writeAudit({
      actorId: user.id,
      actorName: user.name,
      action: lock ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
      entityType: "Auth",
      entityId: user.id,
      summary: lock ? "Account locked after repeated failed sign-ins" : "Failed sign-in",
      metadata: { attempts, ip },
    });
    return failure(lock ? t("accountLocked") : t("invalidCredentials"));
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await prisma.loginAttempt.create({ data: { email, userId: user.id, ipAddress: ip, userAgent, success: true } });
  await createSession(user.id);

  const locale = (LOCALES.includes(user.locale as Locale) ? user.locale : "en") as Locale;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: 365 * 24 * 60 * 60,
    sameSite: "lax",
  });

  await writeAudit({
    actorId: user.id,
    actorName: user.name,
    action: "LOGIN_SUCCESS",
    entityType: "Auth",
    entityId: user.id,
    summary: "Successful sign-in",
    metadata: { ip },
  });

  const roles = user.roles.map((r) => r.role.key);
  const destination = user.mustChangePassword ? "/profile" : (safeNext(formData.get("next")) ?? homeForRoles(roles));
  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  const user = await requireUserOrThrow({ allowTemporaryPassword: true }).catch(() => null);
  await revokeCurrentSession();
  if (user) {
    await writeAudit({ actorId: user.id, actorName: user.name, action: "LOGOUT", entityType: "Auth", entityId: user.id, summary: "User signed out" });
  }
  redirect("/login");
}

export async function forgotPasswordAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const t = await getTranslations("auth");
  const parsed = forgotPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);

  const h = await headers();
  const ip = clientIpFromHeaders(h);
  const limit = rateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!limit.ok) return failure(t("rateLimited"));

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && user.status === "ACTIVE") {
    const token = await issueResetToken(user.id);
    const link = `${process.env.APP_URL || "http://localhost:3000"}/reset-password?token=${token}`;
    await sendEmail({
      to: user.email,
      subject: "Reset your ICT-AMS password",
      text: `Hello ${user.name},\n\nUse this single-use link within 30 minutes to reset your password:\n${link}\n\nIf you did not request this, ignore this email.`,
    });
    await writeAudit({
      actorId: user.id,
      actorName: user.name,
      action: "PASSWORD_RESET_REQUESTED",
      entityType: "Auth",
      entityId: user.id,
      summary: "Password reset requested",
      metadata: { ip },
    });
    if (process.env.NODE_ENV !== "production") console.info(`[dev] Password reset link for ${user.email}: ${link}`);
  }
  return success(t("resetSent"));
}

export async function resetPasswordAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const t = await getTranslations("auth");
  const parsed = resetPasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const issues = passwordIssues(parsed.data.password);
  if (issues.length) return failure(issues.join(" "));

  const tokenHash = hashToken(parsed.data.token);
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now() || record.user.status !== "ACTIVE") {
    return failure(t("resetInvalid"));
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const reset = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${record.userId} FOR UPDATE`;
    const now = new Date();
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, usedAt: null, expiresAt: { gt: now }, user: { status: "ACTIVE" } },
      data: { usedAt: now },
    });
    if (!consumed.count) return false;
    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash, mustChangePassword: false, failedLoginAttempts: 0, lockedUntil: null },
    });
    await tx.passwordResetToken.deleteMany({ where: { userId: record.userId, usedAt: null } });
    await tx.session.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: now } });
    return true;
  });
  if (!reset) return failure(t("resetInvalid"));
  await writeAudit({
    actorId: record.userId,
    actorName: record.user.name,
    action: "PASSWORD_RESET_COMPLETED",
    entityType: "Auth",
    entityId: record.userId,
    summary: "Password reset via single-use link",
  });
  return success(t("resetSuccess"));
}

export async function changePasswordAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const t = await getTranslations("auth");
  const user = await requireUserOrThrow({ allowTemporaryPassword: true });
  const parsed = changePasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const issues = passwordIssues(parsed.data.password);
  if (issues.length) return failure(issues.join(" "));

  const record = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  const valid = await verifyPassword(parsed.data.currentPassword, record.passwordHash);
  if (!valid) return { ok: false, message: t("invalidCredentials"), fieldErrors: { currentPassword: [t("invalidCredentials")] } };
  if (parsed.data.currentPassword.normalize("NFKC") === parsed.data.password.normalize("NFKC")) {
    return failure(t("passwordMustDiffer"));
  }

  const activeTokenHash = await currentSessionHash();
  const passwordHash = await hashPassword(parsed.data.password);
  const changed = await prisma.$transaction(async (tx) => {
    const update = await tx.user.updateMany({
      where: { id: user.id, status: "ACTIVE", passwordHash: record.passwordHash },
      data: { passwordHash, mustChangePassword: false },
    });
    if (!update.count) return false;
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null, ...(activeTokenHash ? { tokenHash: { not: activeTokenHash } } : {}) },
      data: { revokedAt: new Date() },
    });
    await tx.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } });
    return true;
  });
  if (!changed) return failure(t("invalidCredentials"));
  await writeAudit({ actorId: user.id, actorName: user.name, action: "PASSWORD_CHANGED", entityType: "User", entityId: user.id, summary: "Password changed from profile" });
  revalidatePath("/profile");
  if (record.mustChangePassword) redirect(homeForRoles(user.roles));
  return success(t("passwordChanged"));
}

export async function revokeAllSessionsAction(): Promise<ActionState> {
  const user = await requireUserOrThrow();
  await revokeAllUserSessions(user.id);
  await revokeCurrentSession();
  await writeAudit({ actorId: user.id, actorName: user.name, action: "SESSIONS_REVOKED", entityType: "Auth", entityId: user.id, summary: "All sessions revoked" });
  redirect("/login");
}

export async function updateProfileAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const t = await getTranslations("profile");
  const user = await requireUserOrThrow();
  const schema = (await import("@/lib/validation")).updateProfileSchema;
  const parsed = schema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name, phone: parsed.data.phone ?? null, locale: parsed.data.locale, timezone: parsed.data.timezone },
  });
  (await cookies()).set(LOCALE_COOKIE, parsed.data.locale, { path: "/", maxAge: 365 * 24 * 60 * 60, sameSite: "lax" });
  await writeAudit({ actorId: user.id, actorName: user.name, action: "PROFILE_UPDATED", entityType: "User", entityId: user.id, summary: "Profile preferences updated" });
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return success(t("updated"));
}

export async function markNotificationsReadAction(): Promise<ActionState> {
  const user = await requireUserOrThrow();
  await prisma.notification.updateMany({
    where: { userId: user.id, readAt: null, channel: { not: "EMAIL" } },
    data: { readAt: new Date() },
  });
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return success("ok");
}
