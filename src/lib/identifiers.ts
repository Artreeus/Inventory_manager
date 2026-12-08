import type { Prisma } from "@prisma/client";

/**
 * Atomically increments a counter inside the caller's transaction. The
 * upsert/increment is a single SQL statement, so concurrent submissions can
 * never receive the same number.
 */
export async function nextSequence(
  tx: Prisma.TransactionClient,
  key: string,
): Promise<number> {
  const row = await tx.sequence.upsert({
    where: { key },
    create: { key, value: 1 },
    update: { value: { increment: 1 } },
  });
  return row.value;
}

export async function generateAssetTag(
  tx: Prisma.TransactionClient,
  prefix: string,
  year = new Date().getUTCFullYear(),
): Promise<string> {
  const safePrefix = prefix.replace(/[^A-Z0-9]/gi, "").toUpperCase().slice(0, 6) || "GEN";
  const value = await nextSequence(tx, `asset:${safePrefix}:${year}`);
  return `ICT-${safePrefix}-${year}-${String(value).padStart(4, "0")}`;
}

export async function generateTicketNumber(
  tx: Prisma.TransactionClient,
  prefix = "ICT-REQ",
  year = new Date().getUTCFullYear(),
): Promise<string> {
  const value = await nextSequence(tx, `ticket:${year}`);
  return `${prefix}-${year}-${String(value).padStart(5, "0")}`;
}
