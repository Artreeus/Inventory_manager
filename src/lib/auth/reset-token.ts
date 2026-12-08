import { prisma } from "@/lib/prisma";
import { randomToken } from "./password";
import { hashToken } from "./session";

export async function issueResetToken(userId: string) {
  const token = randomToken(32);
  const tokenHash = hashToken(token);
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
    await tx.passwordResetToken.deleteMany({ where: { userId, usedAt: null } });
    await tx.passwordResetToken.create({
      data: { userId, tokenHash, expiresAt: new Date(Date.now() + 30 * 60 * 1000) },
    });
  });
  return token;
}
