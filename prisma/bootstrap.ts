import { PrismaClient, Priority } from "@prisma/client";
import { z } from "zod";
import { hashPassword, passwordIssues } from "../src/lib/auth/password";
import { DEFAULT_ASSET_CATEGORIES, DEFAULT_SERVICE_CATEGORIES } from "../src/lib/constants";
import { PERMISSION_GROUPS, ROLE_DEFINITIONS, ROLE_PERMISSIONS } from "../src/lib/permissions";
import { DEFAULT_SLA_MINUTES } from "../src/lib/sla";

const prisma = new PrismaClient();

async function main() {
  const email = z.email().parse(process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase());
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
  const organisationName = process.env.BOOTSTRAP_ORGANISATION_NAME?.trim();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? "";
  if (!name || !organisationName) throw new Error("Set BOOTSTRAP_ADMIN_NAME and BOOTSTRAP_ORGANISATION_NAME.");
  const issues = passwordIssues(password);
  if (issues.length || password.length < 16 || password.length > 128) {
    throw new Error("Set a unique bootstrap password of 16 to 128 characters with uppercase, lowercase, numbers, and symbols.");
  }
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    // Serialize first-run initialization even when the tables are empty.
    await tx.$executeRaw`LOCK TABLE roles IN SHARE ROW EXCLUSIVE MODE`;
    if (await tx.user.count() || await tx.organisation.count()) {
      throw new Error("Bootstrap requires a fresh database with no users or organisation.");
    }

    const permissions = new Map<string, string>();
    for (const group of PERMISSION_GROUPS) {
      for (const permission of group.permissions) {
        const saved = await tx.permission.upsert({
          where: { key: permission.key },
          create: { ...permission, module: group.module },
          update: {},
        });
        permissions.set(saved.key, saved.id);
      }
    }

    for (const role of ROLE_DEFINITIONS) {
      const saved = await tx.role.create({ data: { ...role, isSystem: true } });
      await tx.rolePermission.createMany({
        data: ROLE_PERMISSIONS[role.key].map((key) => {
          const permissionId = permissions.get(key);
          if (!permissionId) throw new Error(`Missing permission: ${key}`);
          return { roleId: saved.id, permissionId };
        }),
      });
      if (role.key === "SUPER_ADMIN") {
        await tx.user.create({
          data: { name, email, passwordHash, roles: { create: { roleId: saved.id } } },
        });
      }
    }

    await tx.organisation.create({ data: { name: organisationName, code: "ORG" } });
    await tx.assetCategory.createMany({ data: DEFAULT_ASSET_CATEGORIES.map((category, index) => ({ ...category, sortOrder: index + 1 })) });
    await tx.serviceCategory.createMany({
      data: DEFAULT_SERVICE_CATEGORIES.map(({ name, code, priority }, index) => ({
        name, code, defaultPriority: Priority[priority as Priority], sortOrder: index + 1,
      })),
    });
    await tx.sLAConfiguration.createMany({
      data: Object.values(Priority).map((priority) => ({
        priority,
        responseMinutes: DEFAULT_SLA_MINUTES[priority].response,
        resolutionMinutes: DEFAULT_SLA_MINUTES[priority].resolution,
        workingHoursOnly: true,
      })),
    });
  }, { timeout: 30_000 });

  console.log("Organisation and initial administrator created.");
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
