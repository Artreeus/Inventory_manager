import { PERMISSIONS } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { notifyUsers } from "@/lib/notifications";

async function main() {
  const email = process.env.TICKET_MAINTENANCE_ACTOR_EMAIL?.trim().toLowerCase();
  if (!email) throw new Error("Set TICKET_MAINTENANCE_ACTOR_EMAIL before running ticket maintenance.");

  const [actor, setting] = await Promise.all([
    prisma.user.findUnique({
      where: {
        email,
        status: "ACTIVE",
        OR: [{ employeeProfile: null }, { employeeProfile: { isActive: true } }],
        AND: [PERMISSIONS.TICKET_READ_ALL, PERMISSIONS.TICKET_CLOSE].map((key) => ({
          roles: { some: { role: { permissions: { some: { permission: { key } } } } } },
        })),
      },
      select: { id: true, name: true },
    }),
    prisma.systemSetting.findUnique({ where: { key: "auto_close_days" } }),
  ]);
  if (!actor) throw new Error("Ticket maintenance requires an active account with global ticket read and ticket close permissions.");

  const value = setting?.value;
  const days = value && typeof value === "object" && !Array.isArray(value) ? value.days : 7;
  if (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > 60) {
    throw new Error("Set a valid auto-close period from 1 to 60 days in Settings.");
  }

  const now = new Date();
  const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const note = `Automatically closed after ${days} day(s) awaiting confirmation.`;
  let cursor: string | undefined;
  let closed = 0;

  for (;;) {
    const tickets = await prisma.serviceTicket.findMany({
      where: {
        id: cursor ? { gt: cursor } : undefined,
        status: { in: ["RESOLVED", "EMPLOYEE_CONFIRMATION"] },
        resolvedAt: { lte: cutoff },
        resolutionNotes: { not: null },
      },
      select: { id: true, requesterId: true, ticketNumber: true, status: true, resolutionNotes: true, updatedAt: true },
      orderBy: { id: "asc" },
      take: 100,
    });
    if (!tickets.length) break;
    cursor = tickets[tickets.length - 1].id;

    for (const ticket of tickets) {
      if (!ticket.resolutionNotes?.trim()) continue;
      const changed = await prisma.$transaction(async (tx) => {
        const result = await tx.serviceTicket.updateMany({
          where: { id: ticket.id, status: ticket.status, updatedAt: ticket.updatedAt },
          data: { status: "CLOSED", closedAt: now, lastStatusChangedAt: now },
        });
        if (!result.count) return false;
        await tx.ticketStatusHistory.create({
          data: { ticketId: ticket.id, fromStatus: ticket.status, toStatus: "CLOSED", changedById: actor.id, note },
        });
        await tx.auditLog.create({
          data: {
            actorId: actor.id,
            actorName: actor.name,
            action: "TICKET_AUTO_CLOSED",
            entityType: "ServiceTicket",
            entityId: ticket.id,
            summary: `${ticket.ticketNumber} automatically closed after ${days} day(s) awaiting confirmation.`,
          },
        });
        return true;
      });
      if (!changed) continue;
      closed++;
      await notifyUsers({
        userIds: [ticket.requesterId],
        type: "TICKET_CLOSED",
        title: "Request automatically closed",
        body: `${ticket.ticketNumber}: ${note}`,
        href: `/tickets/${ticket.id}`,
        category: "TICKET",
      });
    }
  }

  console.log(`Automatically closed ${closed} ticket(s).`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
