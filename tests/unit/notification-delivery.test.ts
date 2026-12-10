import { expect, it, vi } from "vitest";
import { notifyUsers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findMany: vi.fn() },
    notification: { create: vi.fn(), update: vi.fn() },
    $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  },
}));
vi.mock("@/lib/email", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/email")>(),
  sendEmail: vi.fn().mockResolvedValue({ sent: true }),
}));

it("honors in-app and email preferences independently", async () => {
  const users = [
    { id: "silent", email: "silent@example.invalid", notificationPreference: { inAppEnabled: false, emailEnabled: false } },
    { id: "email", email: "email@example.invalid", notificationPreference: { inAppEnabled: false, emailEnabled: true } },
    { id: "inbox", email: "inbox@example.invalid", notificationPreference: null },
  ];
  vi.mocked(prisma.user.findMany).mockResolvedValueOnce(users as never);
  vi.mocked(prisma.notification.create)
    .mockResolvedValueOnce({ id: "email-record", userId: "email" } as never)
    .mockResolvedValueOnce({ id: "inbox-record", userId: "inbox" } as never);

  await notifyUsers({ userIds: users.map(({ id }) => id), type: "TEST", title: "Delivery test", body: "Test notification", email: true });

  expect(prisma.notification.create).toHaveBeenCalledTimes(2);
  expect(prisma.notification.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ userId: "email", channel: "EMAIL", emailStatus: "PENDING" }),
  });
  expect(prisma.notification.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ userId: "inbox", channel: "IN_APP", emailStatus: null }),
  });
  expect(sendEmail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ to: "email@example.invalid" }));
  expect(prisma.notification.update).toHaveBeenCalledWith({
    where: { id: "email-record" }, data: { emailStatus: "SENT", emailError: null },
  });
});
