import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow, requireUserOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { assertSameOrigin, created, handleApiError, ok, parseJson } from "@/lib/api";
import { assetCategorySchema } from "@/lib/validation";

const apiAssetCategorySchema = assetCategorySchema.extend({
  isActive: z.boolean().default(true),
});

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireUserOrThrow();
    const categories = await prisma.assetCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { assets: true } } },
    });
    return ok(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requirePermissionOrThrow(PERMISSIONS.CATEGORY_MANAGE);
    const input = await parseJson(request, apiAssetCategorySchema);
    const category = await prisma.$transaction(async (tx) => {
      const record = await tx.assetCategory.create({
        data: {
          name: input.name,
          code: input.code.toUpperCase(),
          prefix: input.prefix.toUpperCase(),
          description: input.description ?? null,
          parentId: input.parentId ?? null,
          isActive: input.isActive,
          sortOrder: input.sortOrder ?? 10,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_CATEGORY_CREATED",
          entityType: "AssetCategory",
          entityId: record.id,
          summary: `Created asset category ${record.name}.`,
        },
      });
      return record;
    });
    return created(category);
  } catch (error) {
    return handleApiError(error);
  }
}
