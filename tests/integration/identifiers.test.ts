import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { generateAssetTag, generateTicketNumber } from "@/lib/identifiers";

const TEST_YEAR = 2099;

afterAll(async () => {
  await prisma.sequence.deleteMany({
    where: {
      key: { in: [`asset:TST:${TEST_YEAR}`, `ticket:${TEST_YEAR}`] },
    },
  });
  await prisma.$disconnect();
});

const TX_OPTIONS = { maxWait: 15_000, timeout: 15_000 };

describe("Atomic identifier generation under concurrency", () => {
  it("never produces duplicate asset tags across concurrent transactions", async () => {
    const tags = await Promise.all(
      Array.from({ length: 12 }, () =>
        prisma.$transaction((tx) => generateAssetTag(tx, "TST", TEST_YEAR), TX_OPTIONS),
      ),
    );
    expect(new Set(tags).size).toBe(12);
    expect(tags.every((tag) => /^ICT-TST-2099-\d{4}$/.test(tag))).toBe(true);
  });

  it("never produces duplicate ticket numbers across concurrent transactions", async () => {
    const numbers = await Promise.all(
      Array.from({ length: 12 }, () =>
        prisma.$transaction((tx) => generateTicketNumber(tx, "ICT-REQ", TEST_YEAR), TX_OPTIONS),
      ),
    );
    expect(new Set(numbers).size).toBe(12);
    expect(numbers.every((num) => /^ICT-REQ-2099-\d{5}$/.test(num))).toBe(true);
  });
});
