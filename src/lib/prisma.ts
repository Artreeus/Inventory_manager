import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
    transactionOptions: {
      maxWait: 10_000,
      timeout: 15_000,
    },
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

/** Models that support soft deletion / archival. */
export const SOFT_DELETE_MODELS = ["Asset", "User", "EmployeeProfile"] as const;
