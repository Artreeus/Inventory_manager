import { prisma } from "@/lib/prisma";
import { sendEmail, escapeHtml } from "@/lib/email";

export type NotificationPayload = {
  userIds: string[];
  type: string;
  title: string;
  body: string;
  href?: string;
  category?: string;
  metadata?: Record<string, unknown>;
  organisationId?: string | null;
  email?: boolean;
};

/**
 * Creates in-app notifications and optionally attempts email delivery.
 * Email failure is recorded but never thrown — business operations continue.
 */
export async function notifyUsers(payload: NotificationPayload): Promise<void> {
  const userIds = [...new Set(payload.userIds)].filter(Boolean);
  if (userIds.length === 0) return;

  try {
    const users = await prisma.user.findMany({
      where: { id: { in: userIds }, status: "ACTIVE" },
      select: {
        id: true,
        email: true,
        name: true,
        notificationPreference: { select: { inAppEnabled: true, emailEnabled: true } },
      },
    });

    const deliveries = users.flatMap((user) => {
      const inApp = user.notificationPreference?.inAppEnabled !== false;
      const email = payload.email === true && user.notificationPreference?.emailEnabled === true;
      if (!inApp && !email) return [];
      return [{ user, inApp, email }];
    });
    if (!deliveries.length) return;

    const created = await prisma.$transaction(
      deliveries.map(({ user, inApp, email }) =>
        prisma.notification.create({
          data: {
            userId: user.id,
            organisationId: payload.organisationId ?? undefined,
            type: payload.type,
            title: payload.title,
            body: payload.body,
            href: payload.href,
            category: payload.category ?? "SYSTEM",
            metadata: (payload.metadata ?? undefined) as never,
            channel: email ? (inApp ? "BOTH" : "EMAIL") : "IN_APP",
            emailStatus: email ? "PENDING" : null,
          },
        }),
      ),
    );

    if (payload.email) {
      await Promise.allSettled(
        created
          .flatMap((notification, index) => deliveries[index].email ? [{ notification, user: deliveries[index].user }] : [])
          .map(async ({ notification, user }) => {
            const result = await sendEmail({
              to: user.email,
              subject: `[ICT-AMS] ${payload.title}`,
              text: `${payload.body}\n\n${payload.href ? `${process.env.APP_URL ?? ""}${payload.href}` : ""}`,
              html: `<p>${escapeHtml(payload.body)}</p>${
                payload.href
                  ? `<p><a href="${escapeHtml((process.env.APP_URL ?? "") + payload.href)}">Open in ICT-AMS</a></p>`
                  : ""
              }`,
            });
            await prisma.notification.update({
              where: { id: notification.id },
              data: {
                emailStatus: result.sent ? "SENT" : "FAILED",
                emailError: result.error ?? null,
              },
            });
          }),
      );
    }
  } catch (error) {
    console.error("[notifications] failed to create notification", error);
  }
}

/** Resolves all users that hold a given permission, with optional wing scope. */
export async function usersWithPermission(permission: string, wingId?: string | null): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      roles: { some: { role: { permissions: { some: { permission: { key: permission } } } } } },
      ...(wingId ? { employeeProfile: { wingId } } : {}),
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}
