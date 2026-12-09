"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { writeAudit } from "@/lib/audit";
import {
  failure,
  formToObject,
  success,
  validationError,
  type ActionState,
} from "@/lib/form";
import { assetCategorySchema, serviceCategorySchema } from "@/lib/validation";

function prismaFailure(error: unknown, duplicate: string): ActionState {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    return failure(duplicate);
  }
  console.error("[categories:action]", error);
  return failure("The category could not be saved. Please try again.");
}

export async function saveAssetCategoryAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.CATEGORY_MANAGE);
  const id = String(formData.get("id") ?? "");
  const parsed = assetCategorySchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  try {
    if (id) {
      const before = await prisma.assetCategory.findUnique({ where: { id } });
      if (!before) return failure("Category not found.");
      const updated = await prisma.assetCategory.update({
        where: { id },
        data: {
          name: input.name,
          code: input.code.toUpperCase(),
          prefix: input.prefix.toUpperCase(),
          description: input.description ?? null,
          parentId: input.parentId ?? null,
          isActive: input.isActive,
          sortOrder: input.sortOrder ?? 0,
        },
      });
      await writeAudit({
        actorId: user.id,
        actorName: user.name,
        action: "ASSET_CATEGORY_UPDATED",
        entityType: "AssetCategory",
        entityId: id,
        summary: `Updated asset category ${updated.name}.`,
        before: { name: before.name, prefix: before.prefix } as never,
        after: { name: updated.name, prefix: updated.prefix } as never,
      });
      revalidatePath("/assets/categories");
      return success("Asset category updated.");
    }

    const created = await prisma.assetCategory.create({
      data: {
        name: input.name,
        code: input.code.toUpperCase(),
        prefix: input.prefix.toUpperCase(),
        description: input.description ?? null,
        parentId: input.parentId ?? null,
        isActive: input.isActive,
        sortOrder: input.sortOrder ?? 0,
      },
    });
    await writeAudit({
      actorId: user.id,
      actorName: user.name,
      action: "ASSET_CATEGORY_CREATED",
      entityType: "AssetCategory",
      entityId: created.id,
      summary: `Created asset category ${created.name}.`,
      after: { name: created.name, prefix: created.prefix } as never,
    });
  } catch (error) {
    return prismaFailure(error, "A category with that code or prefix already exists.");
  }

  revalidatePath("/assets/categories");
  revalidatePath("/assets/new");
  return success("Asset category created.");
}

export async function saveServiceCategoryAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.CATEGORY_MANAGE);
  const id = String(formData.get("id") ?? "");
  const parsed = serviceCategorySchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  try {
    if (id) {
      const before = await prisma.serviceCategory.findUnique({ where: { id } });
      if (!before) return failure("Service category not found.");
      const updated = await prisma.serviceCategory.update({
        where: { id },
        data: {
          name: input.name,
          code: input.code.toUpperCase(),
          description: input.description ?? null,
          defaultPriority: input.defaultPriority,
          isActive: input.isActive,
          sortOrder: input.sortOrder ?? 0,
        },
      });
      await writeAudit({
        actorId: user.id,
        actorName: user.name,
        action: "SERVICE_CATEGORY_UPDATED",
        entityType: "ServiceCategory",
        entityId: id,
        summary: `Updated service category ${updated.name}.`,
        before: { name: before.name, priority: before.defaultPriority } as never,
        after: { name: updated.name, priority: updated.defaultPriority } as never,
      });
      revalidatePath("/assets/categories");
      return success("Service category updated.");
    }

    const created = await prisma.serviceCategory.create({
      data: {
        name: input.name,
        code: input.code.toUpperCase(),
        description: input.description ?? null,
        defaultPriority: input.defaultPriority,
        isActive: input.isActive,
        sortOrder: input.sortOrder ?? 0,
      },
    });
    await writeAudit({
      actorId: user.id,
      actorName: user.name,
      action: "SERVICE_CATEGORY_CREATED",
      entityType: "ServiceCategory",
      entityId: created.id,
      summary: `Created service category ${created.name}.`,
      after: { name: created.name, priority: created.defaultPriority } as never,
    });
  } catch (error) {
    return prismaFailure(error, "A service category with that code already exists.");
  }

  revalidatePath("/assets/categories");
  revalidatePath("/tickets/new");
  return success("Service category created.");
}

export async function toggleCategoryActiveAction(
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.CATEGORY_MANAGE);
  const id = String(formData.get("id") ?? "");
  const kind = String(formData.get("kind") ?? "");
  if (!id) return failure("Missing category reference.");

  if (kind === "service") {
    const record = await prisma.serviceCategory.findUnique({ where: { id } });
    if (!record) return failure("Service category not found.");
    await prisma.serviceCategory.update({ where: { id }, data: { isActive: !record.isActive } });
    await writeAudit({
      actorId: user.id,
      actorName: user.name,
      action: "SERVICE_CATEGORY_TOGGLED",
      entityType: "ServiceCategory",
      entityId: id,
      summary: `${record.isActive ? "Deactivated" : "Activated"} service category ${record.name}.`,
    });
    revalidatePath("/assets/categories");
    return success(record.isActive ? "Service category deactivated." : "Service category activated.");
  }

  const record = await prisma.assetCategory.findUnique({ where: { id } });
  if (!record) return failure("Asset category not found.");
  await prisma.assetCategory.update({ where: { id }, data: { isActive: !record.isActive } });
  await writeAudit({
    actorId: user.id,
    actorName: user.name,
    action: "ASSET_CATEGORY_TOGGLED",
    entityType: "AssetCategory",
    entityId: id,
    summary: `${record.isActive ? "Deactivated" : "Activated"} asset category ${record.name}.`,
  });
  revalidatePath("/assets/categories");
  return success(record.isActive ? "Asset category deactivated." : "Asset category activated.");
}
