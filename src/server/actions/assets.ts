"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { assetScopeWhere } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { assertPermission } from "@/lib/auth/guards";
import { notifyUsers, usersWithPermission } from "@/lib/notifications";
import { generateAssetTag } from "@/lib/identifiers";
import { failure, formToObject, success, validationError, type ActionState } from "@/lib/form";
import {
  assetAssignmentSchema,
  assetSchema,
  assetStatusSchema,
  assetTransferSchema,
  disposalSchema,
  maintenanceSchema,
  transferDecisionSchema,
} from "@/lib/validation";
import { ASSET_STATUS_TRANSITIONS, type AssetStatusValue } from "@/lib/constants";
import { toDate } from "@/lib/format";
import { ApiError } from "@/lib/api";
import { encodeAssetImageFile, validateAssetImageDataUrl } from "@/lib/asset-image";
import { UploadError } from "@/lib/storage";
import { resolveAssetLocation as locationFrom, resolveTransferDestination } from "@/server/services/asset-location";

async function extractImageKeyUpdate(formData: FormData): Promise<{ provided: boolean; imageKey: string | null } | { error: string }> {
  const removeFlag = formData.get("removeImage");
  const imageData = formData.get("imageData");
  const imageFile = formData.get("imageFile");

  try {
    if (typeof imageData === "string" && imageData.trim().length > 0) {
      return { provided: true, imageKey: validateAssetImageDataUrl(imageData) };
    }
    if (imageFile instanceof File && imageFile.size > 0) {
      return { provided: true, imageKey: await encodeAssetImageFile(imageFile) };
    }
    if (removeFlag === "true") {
      return { provided: true, imageKey: null };
    }
    return { provided: false, imageKey: null };
  } catch (err) {
    if (err instanceof UploadError) return { error: err.message };
    return { error: "Could not process the uploaded asset image." };
  }
}

function prismaFailure(error: unknown, duplicateMessage = "A record with this serial number already exists."): ActionState {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return failure(duplicateMessage);
    if (error.code === "P2003") return failure("A referenced record does not exist or is in use.");
  }
  console.error("[assets:action]", error);
  return failure("The asset operation could not be completed. Please review the details and try again.");
}

export async function createAssetAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_CREATE);
  const parsed = assetSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const category = await prisma.assetCategory.findUnique({ where: { id: input.categoryId } });
  if (!category || !category.isActive) return failure("Select an active asset category.");

  const location = await locationFrom(input);
  if (!location) return failure("The selected location could not be resolved.");

  let assignee: { id: string; userId: string; name: string } | null = null;
  if (input.currentAssigneeId) {
    assertPermission(user, PERMISSIONS.ASSET_ASSIGN);
    const employee = await prisma.employeeProfile.findUnique({
      where: { id: input.currentAssigneeId },
      include: { user: { select: { id: true, name: true } } },
    });
    if (!employee || !employee.isActive) return failure("The selected employee is not active.");
    assignee = { id: employee.id, userId: employee.user.id, name: employee.user.name };
  }

  const imageUpdate = await extractImageKeyUpdate(formData);
  if ("error" in imageUpdate) return failure(imageUpdate.error);

  let created;
  try {
    created = await prisma.$transaction(async (tx) => {
      const assetTag = await generateAssetTag(tx, category.prefix);
      const asset = await tx.asset.create({
        data: {
          assetTag,
          name: input.name,
          categoryId: category.id,
          subcategoryId: input.subcategoryId ?? null,
          brand: input.brand,
          model: input.model,
          serialNumber: input.serialNumber,
          manufacturer: input.manufacturer,
          purchaseDate: toDate(input.purchaseDate),
          purchasePrice: input.purchasePrice ?? null,
          currency: input.currency,
          warrantyStart: toDate(input.warrantyStart),
          warrantyEnd: toDate(input.warrantyEnd),
          supplier: input.supplier,
          invoiceNumber: input.invoiceNumber,
          condition: input.condition,
          status: assignee ? "ASSIGNED" : input.status,
          wingId: location.wingId,
          departmentId: location.departmentId,
          roomId: location.roomId,
          currentAssigneeId: assignee?.id ?? null,
          ipAddress: input.ipAddress,
          macAddress: input.macAddress,
          specifications: input.specifications ? { summary: input.specifications } : undefined,
          description: input.description,
          imageKey: imageUpdate.provided ? imageUpdate.imageKey : null,
          customFields: input.customFields as Prisma.InputJsonValue | undefined,
          createdById: user.id,
        },
      });

      if (assignee) {
        await tx.assetAssignment.create({
          data: {
            assetId: asset.id,
            employeeId: assignee.id,
            roomId: location.roomId,
            departmentId: location.departmentId,
            wingId: location.wingId,
            assignedById: user.id,
            conditionAtHandover: input.condition,
            handoverNotes: "Asset registered and assigned at intake.",
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_CREATED",
          entityType: "Asset",
          entityId: asset.id,
          summary: `Registered asset ${asset.assetTag} (${asset.name}).`,
          after: { assetTag: asset.assetTag, name: asset.name, status: asset.status, category: category.name } as never,
        },
      });
      return asset;
    });
  } catch (error) {
    return prismaFailure(error);
  }

  if (assignee) {
    await notifyUsers({
      userIds: [assignee.userId],
      type: "ASSET_ASSIGNED",
      title: "ICT equipment assigned to you",
      body: `${created.name} (${created.assetTag}) has been assigned to you. Please acknowledge receipt in the asset register.`,
      href: `/assets/${created.id}`,
      category: "ASSET",
      organisationId: user.organisation?.id,
    });
  }

  revalidatePath("/assets");
  revalidatePath("/dashboard");
  redirect(`/assets/${created.id}?created=1`);
}

export async function updateAssetAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_UPDATE);
  const id = String(formData.get("assetId") ?? "");
  if (!id) return failure("Missing asset reference.");
  const existing = await prisma.asset.findFirst({ where: { AND: [{ id }, assetScopeWhere(user)] } });
  if (!existing) return failure("Asset not found or outside your access scope.");

  const parsed = assetSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;
  const location = await locationFrom(input);
  if (!location) return failure("The selected location could not be resolved.");

  const imageUpdate = await extractImageKeyUpdate(formData);
  if ("error" in imageUpdate) return failure(imageUpdate.error);

  try {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.asset.update({
        where: { id },
        data: {
          name: input.name,
          categoryId: input.categoryId,
          subcategoryId: input.subcategoryId ?? null,
          brand: input.brand,
          model: input.model,
          serialNumber: input.serialNumber,
          manufacturer: input.manufacturer,
          purchaseDate: toDate(input.purchaseDate),
          purchasePrice: input.purchasePrice ?? null,
          currency: input.currency,
          warrantyStart: toDate(input.warrantyStart),
          warrantyEnd: toDate(input.warrantyEnd),
          supplier: input.supplier,
          invoiceNumber: input.invoiceNumber,
          condition: input.condition,
          wingId: location.wingId,
          departmentId: location.departmentId,
          roomId: location.roomId,
          ipAddress: input.ipAddress,
          macAddress: input.macAddress,
          specifications: input.specifications ? { summary: input.specifications } : undefined,
          description: input.description,
          ...(imageUpdate.provided ? { imageKey: imageUpdate.imageKey } : {}),
          customFields: input.customFields as Prisma.InputJsonValue | undefined,
          updatedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_UPDATED",
          entityType: "Asset",
          entityId: id,
          summary: `Updated asset ${existing.assetTag}.`,
          before: { name: existing.name, status: existing.status, condition: existing.condition, roomId: existing.roomId } as never,
          after: { name: updated.name, status: updated.status, condition: updated.condition, roomId: updated.roomId } as never,
        },
      });
    });
  } catch (error) {
    return prismaFailure(error);
  }

  revalidatePath(`/assets/${id}`);
  revalidatePath("/assets");
  return success("Asset updated successfully.");
}

export async function assignAssetAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_ASSIGN);
  const assetId = String(formData.get("assetId") ?? "");
  if (!assetId) return failure("Missing asset reference.");
  const parsed = assetAssignmentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  const input = parsed.data;

  const asset = await prisma.asset.findFirst({ where: { AND: [{ id: assetId }, assetScopeWhere(user)] } });
  if (!asset) return failure("Asset not found or outside your access scope.");
  if (["UNDER_MAINTENANCE", "DISPOSED", "RETIRED"].includes(asset.status)) {
    return failure("Assets under maintenance, retired, or disposed cannot be assigned.");
  }

  let employee: { id: string; userId: string; name: string; roomId: string | null; departmentId: string; wingId: string } | null = null;
  if (input.employeeId) {
    const record = await prisma.employeeProfile.findUnique({
      where: { id: input.employeeId },
      include: { user: { select: { id: true, name: true } } },
    });
    if (!record || !record.isActive) return failure("Select an active employee.");
    employee = {
      id: record.id,
      userId: record.user.id,
      name: record.user.name,
      roomId: record.roomId,
      departmentId: record.departmentId,
      wingId: record.wingId,
    };
  }
  if (!input.employeeId && !input.roomId && !asset.roomId) {
    return failure("Select an employee or a room for this assignment.");
  }

  const location = await locationFrom({
    wingId: input.wingId || employee?.wingId,
    departmentId: input.departmentId || employee?.departmentId,
    roomId: input.roomId || employee?.roomId || asset.roomId || undefined,
  });
  if (!location) return failure("The selected location could not be resolved.");

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM assets WHERE id = ${assetId} FOR UPDATE`;
      const lockedAsset = await tx.asset.findUniqueOrThrow({ where: { id: assetId }, select: { status: true } });
      if (["UNDER_MAINTENANCE", "DISPOSED", "RETIRED"].includes(lockedAsset.status)) {
        throw new Error("ASSET_NOT_ASSIGNABLE");
      }
      await tx.assetAssignment.updateMany({
        where: { assetId, isCurrent: true },
        data: { isCurrent: false, status: "ENDED", endedAt: new Date() },
      });
      await tx.assetAssignment.create({
        data: {
          assetId,
          employeeId: employee?.id ?? null,
          roomId: location.roomId,
          departmentId: location.departmentId,
          wingId: location.wingId,
          assignedById: user.id,
          handoverNotes: input.handoverNotes,
          conditionAtHandover: input.conditionAtHandover ?? asset.condition,
        },
      });
      await tx.asset.update({
        where: { id: assetId },
        data: {
          currentAssigneeId: employee?.id ?? null,
          roomId: location.roomId,
          departmentId: location.departmentId,
          wingId: location.wingId,
          status: employee ? "ASSIGNED" : "IN_USE",
          updatedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_ASSIGNED",
          entityType: "Asset",
          entityId: assetId,
          summary: employee ? `Assigned ${asset.assetTag} to ${employee.name}.` : `Assigned ${asset.assetTag} to a room.`,
          before: { currentAssigneeId: asset.currentAssigneeId, roomId: asset.roomId } as never,
          after: { currentAssigneeId: employee?.id ?? null, roomId: location.roomId } as never,
        },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ASSET_NOT_ASSIGNABLE") {
      return failure("Assets under maintenance, retired, or disposed cannot be assigned.");
    }
    return prismaFailure(error);
  }

  if (employee) {
    await notifyUsers({
      userIds: [employee.userId],
      type: "ASSET_ASSIGNED",
      title: "ICT equipment assigned to you",
      body: `${asset.name} (${asset.assetTag}) has been assigned to you. Please acknowledge receipt.`,
      href: `/assets/${assetId}`,
      category: "ASSET",
      organisationId: user.organisation?.id,
    });
  }

  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/assets");
  return success(employee ? "Asset assigned successfully." : "Asset placed in the selected room.");
}

export async function acknowledgeAssignmentAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_ACKNOWLEDGE);
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const decision = String(formData.get("decision") ?? "ACKNOWLEDGED");
  const note = String(formData.get("note") ?? "").slice(0, 1000) || null;
  if (!assignmentId) return failure("Missing assignment reference.");
  if (!user.employee) return failure("No employee profile is linked to your account.");

  const assignment = await prisma.assetAssignment.findFirst({
    where: { id: assignmentId, employeeId: user.employee.id, isCurrent: true },
    include: { asset: { select: { id: true, assetTag: true, name: true } } },
  });
  if (!assignment) return failure("Assignment not found.");

  const accepted = decision === "ACKNOWLEDGED";
  await prisma.$transaction([
    prisma.assetAssignment.update({
      where: { id: assignmentId },
      data: {
        acknowledgementStatus: accepted ? "ACKNOWLEDGED" : "DECLINED",
        acknowledgedAt: new Date(),
        acknowledgementNote: note,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: accepted ? "ASSET_ACKNOWLEDGED" : "ASSET_HANDOVER_DECLINED",
        entityType: "Asset",
        entityId: assignment.asset.id,
        summary: accepted
          ? `Handover acknowledged for ${assignment.asset.assetTag}.`
          : `Handover declined for ${assignment.asset.assetTag}.`,
        metadata: { note } as never,
      },
    }),
  ]);

  if (!accepted) {
    const admins = await usersWithPermission(PERMISSIONS.ASSET_ASSIGN);
    await notifyUsers({
      userIds: admins,
      type: "ASSET_TRANSFER_REJECTED",
      title: "Handover declined",
      body: `${user.name} declined the handover of ${assignment.asset.name} (${assignment.asset.assetTag}).`,
      href: `/assets/${assignment.asset.id}`,
      category: "ASSET",
      organisationId: user.organisation?.id,
    });
  }

  revalidatePath(`/assets/${assignment.asset.id}`);
  return success(accepted ? "Handover acknowledged." : "Handover declined. ICT has been notified.");
}

export async function requestTransferAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_TRANSFER_REQUEST);
  const assetId = String(formData.get("assetId") ?? "");
  const parsed = assetTransferSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (!assetId) return failure("Missing asset reference.");
  const input = parsed.data;

  const asset = await prisma.asset.findFirst({
    where: { AND: [{ id: assetId }, assetScopeWhere(user)] },
    include: { currentAssignee: { select: { id: true } } },
  });
  if (!asset) return failure("Asset not found or outside your access scope.");
  if (["DISPOSED", "RETIRED", "INACTIVE"].includes(asset.status)) return failure("This asset is not eligible for transfer.");

  const pending = await prisma.assetTransfer.count({ where: { assetId, status: "PENDING" } });
  if (pending > 0) return failure("A transfer request for this asset is already awaiting approval.");

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM assets WHERE id = ${assetId} FOR UPDATE`;
      const current = await tx.asset.findFirst({ where: { AND: [{ id: assetId }, assetScopeWhere(user)] } });
      if (!current || ["DISPOSED", "RETIRED", "INACTIVE"].includes(current.status)) {
        throw new ApiError(422, "ASSET_NOT_TRANSFERABLE", "This asset is not eligible for transfer.");
      }
      const existingPending = await tx.assetTransfer.count({ where: { assetId, status: "PENDING" } });
      if (existingPending > 0) throw new Error("TRANSFER_ALREADY_PENDING");
      const destination = await resolveTransferDestination(tx, input);
      const transfer = await tx.assetTransfer.create({
        data: {
          assetId,
          fromEmployeeId: current.currentAssigneeId,
          toEmployeeId: destination.employeeId,
          fromRoomId: current.roomId,
          toRoomId: destination.roomId,
          fromDepartmentId: current.departmentId,
          toDepartmentId: destination.departmentId,
          fromWingId: current.wingId,
          toWingId: destination.wingId,
          reason: input.reason,
          notes: input.notes,
          requestedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_TRANSFER_REQUESTED",
          entityType: "Asset",
          entityId: assetId,
          summary: `Transfer requested for ${current.assetTag}${destination.employeeName ? ` to ${destination.employeeName}` : ""}.`,
          metadata: { transferId: transfer.id, reason: input.reason } as never,
        },
      });
    });
  } catch (error) {
    if (error instanceof ApiError) return failure(error.message);
    if (error instanceof Error && error.message === "TRANSFER_ALREADY_PENDING") {
      return failure("A transfer request for this asset is already awaiting approval.");
    }
    return prismaFailure(error);
  }

  const approvers = await usersWithPermission(PERMISSIONS.ASSET_TRANSFER_APPROVE);
  await notifyUsers({
    userIds: approvers,
    type: "ASSET_TRANSFER_REQUESTED",
    title: "Asset transfer awaiting approval",
    body: `${user.name} requested transfer of ${asset.name} (${asset.assetTag}). Reason: ${input.reason}`,
    href: "/assets/transfers",
    category: "ASSET",
    organisationId: user.organisation?.id,
  });

  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/assets/transfers");
  return success("Transfer request submitted for approval.");
}

export async function decideTransferAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_TRANSFER_APPROVE);
  const transferId = String(formData.get("transferId") ?? "");
  const parsed = transferDecisionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (!transferId) return failure("Missing transfer reference.");

  const transfer = await prisma.assetTransfer.findUnique({
    where: { id: transferId },
    include: { asset: true, requestedBy: { select: { id: true, name: true } } },
  });
  if (!transfer) return failure("Transfer request not found.");
  if (transfer.status !== "PENDING") return failure("This transfer request has already been decided.");

  if (parsed.data.decision === "REJECTED") {
    const rejected = await prisma.$transaction(async (tx) => {
      const update = await tx.assetTransfer.updateMany({
        where: { id: transferId, status: "PENDING" },
        data: { status: "REJECTED", approvedById: user.id, approvedAt: new Date(), rejectionReason: parsed.data.rejectionReason },
      });
      if (!update.count) return false;
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_TRANSFER_REJECTED",
          entityType: "Asset",
          entityId: transfer.assetId,
          summary: `Transfer rejected for ${transfer.asset.assetTag}.`,
          metadata: { transferId, reason: parsed.data.rejectionReason } as never,
        },
      });
      return true;
    });
    if (!rejected) return failure("This transfer request has already been decided.");
    await notifyUsers({
      userIds: [transfer.requestedById],
      type: "ASSET_TRANSFER_REJECTED",
      title: "Asset transfer rejected",
      body: `Your transfer request for ${transfer.asset.name} (${transfer.asset.assetTag}) was rejected.`,
      href: "/assets/transfers",
      category: "ASSET",
      organisationId: user.organisation?.id,
    });
    revalidatePath("/assets/transfers");
    return success("Transfer request rejected.");
  }

  if (parsed.data.decision !== "APPROVED") return failure("Choose approve or reject.");

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM assets WHERE id = ${transfer.assetId} FOR UPDATE`;
      const now = new Date();
      const decided = await tx.assetTransfer.updateMany({
        where: { id: transferId, status: "PENDING" },
        data: { status: "COMPLETED", approvedById: user.id, approvedAt: now, completedAt: now },
      });
      if (!decided.count) throw new ApiError(409, "TRANSFER_ALREADY_DECIDED", "This transfer request has already been decided.");
      const current = await tx.asset.findUniqueOrThrow({ where: { id: transfer.assetId } });
      if (["DISPOSED", "RETIRED", "INACTIVE"].includes(current.status) ||
          current.currentAssigneeId !== transfer.fromEmployeeId || current.roomId !== transfer.fromRoomId ||
          current.departmentId !== transfer.fromDepartmentId || current.wingId !== transfer.fromWingId) {
        throw new ApiError(409, "ASSET_CHANGED", "The asset changed after the transfer request. Reject it and submit a new request.");
      }
      const destination = await resolveTransferDestination(tx, transfer);
      await tx.assetTransfer.update({
        where: { id: transferId },
        data: { toRoomId: destination.roomId, toDepartmentId: destination.departmentId, toWingId: destination.wingId },
      });
      await tx.assetAssignment.updateMany({
        where: { assetId: transfer.assetId, isCurrent: true },
        data: { isCurrent: false, status: "ENDED", endedAt: new Date() },
      });
      await tx.assetAssignment.create({
        data: {
          assetId: transfer.assetId,
          employeeId: transfer.toEmployeeId,
          roomId: destination.roomId,
          departmentId: destination.departmentId,
          wingId: destination.wingId,
          assignedById: user.id,
          handoverNotes: `Assigned through approved transfer request. ${transfer.reason}`,
          conditionAtHandover: current.condition,
        },
      });
      await tx.asset.update({
        where: { id: transfer.assetId },
        data: {
          currentAssigneeId: transfer.toEmployeeId,
          roomId: destination.roomId,
          departmentId: destination.departmentId,
          wingId: destination.wingId,
          status: transfer.toEmployeeId ? "ASSIGNED" : "IN_USE",
          updatedById: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_TRANSFER_APPROVED",
          entityType: "Asset",
          entityId: transfer.assetId,
          summary: `Transfer completed for ${transfer.asset.assetTag}.`,
          metadata: { transferId } as never,
        },
      });
    });
  } catch (error) {
    if (error instanceof ApiError) return failure(error.message);
    return prismaFailure(error);
  }

  const recipients = [transfer.requestedById];
  if (transfer.toEmployeeId) {
    const target = await prisma.employeeProfile.findUnique({ where: { id: transfer.toEmployeeId }, select: { userId: true } });
    if (target) recipients.push(target.userId);
  }
  await notifyUsers({
    userIds: recipients,
    type: "ASSET_TRANSFER_APPROVED",
    title: "Asset transfer approved",
    body: `The transfer of ${transfer.asset.name} (${transfer.asset.assetTag}) has been approved and completed.`,
    href: `/assets/${transfer.assetId}`,
    category: "ASSET",
    organisationId: user.organisation?.id,
  });

  revalidatePath("/assets/transfers");
  revalidatePath(`/assets/${transfer.assetId}`);
  return success("Transfer approved and asset reassigned.");
}

export async function recordMaintenanceAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_MAINTENANCE_MANAGE);
  const assetId = String(formData.get("assetId") ?? "");
  const parsed = maintenanceSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (!assetId) return failure("Missing asset reference.");
  const input = parsed.data;

  const asset = await prisma.asset.findFirst({ where: { AND: [{ id: assetId }, assetScopeWhere(user)] } });
  if (!asset) return failure("Asset not found or outside your access scope.");
  if (["DISPOSED", "RETIRED"].includes(asset.status)) {
    return failure("Maintenance cannot be recorded for retired or disposed assets.");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const record = await tx.assetMaintenance.create({
        data: {
          assetId,
          type: input.type,
          problemDescription: input.problemDescription,
          maintenanceDate: toDate(input.maintenanceDate) ?? new Date(),
          technicianId: input.technicianId || user.id,
          serviceProvider: input.serviceProvider,
          cost: input.cost ?? null,
          partsReplaced: input.partsReplaced,
          workPerformed: input.workPerformed,
          downtimeHours: input.downtimeHours ?? null,
          resolution: input.resolution,
          nextMaintenanceDate: toDate(input.nextMaintenanceDate),
          status: input.status,
          createdById: user.id,
        },
      });
      const nextStatus =
        input.status === "OPEN"
          ? "UNDER_MAINTENANCE"
          : input.status === "CANCELLED" && asset.status !== "UNDER_MAINTENANCE"
            ? asset.status
            : asset.currentAssigneeId
              ? "ASSIGNED"
              : "AVAILABLE";
      await tx.asset.update({ where: { id: assetId }, data: { status: nextStatus, updatedById: user.id } });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          actorName: user.name,
          action: "ASSET_MAINTENANCE_RECORDED",
          entityType: "Asset",
          entityId: assetId,
          summary: `${input.type} maintenance recorded for ${asset.assetTag}.`,
          metadata: { maintenanceId: record.id, status: input.status } as never,
        },
      });
    });
  } catch (error) {
    return prismaFailure(error);
  }

  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/assets/maintenance");
  revalidatePath("/assets");
  return success("Maintenance record saved.");
}

export async function changeAssetStatusAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_UPDATE);
  const assetId = String(formData.get("assetId") ?? "");
  const parsed = assetStatusSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (!assetId) return failure("Missing asset reference.");
  if (parsed.data.status === "DISPOSED") return failure("Use the disposal action to dispose of an asset.");

  const asset = await prisma.asset.findFirst({ where: { AND: [{ id: assetId }, assetScopeWhere(user)] } });
  if (!asset) return failure("Asset not found or outside your access scope.");
  const allowed = ASSET_STATUS_TRANSITIONS[asset.status as AssetStatusValue] ?? [];
  if (!allowed.includes(parsed.data.status)) {
    return failure(`An asset cannot move from ${asset.status.toLowerCase().replaceAll("_", " ")} to ${parsed.data.status.toLowerCase().replaceAll("_", " ")}.`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.asset.update({
      where: { id: assetId },
      data: {
        status: parsed.data.status,
        updatedById: user.id,
        ...(parsed.data.status === "AVAILABLE" ? { currentAssigneeId: null } : {}),
      },
    });
    if (parsed.data.status === "AVAILABLE") {
      await tx.assetAssignment.updateMany({
        where: { assetId, isCurrent: true },
        data: { isCurrent: false, status: "ENDED", endedAt: new Date() },
      });
    }
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: "ASSET_STATUS_CHANGED",
        entityType: "Asset",
        entityId: assetId,
        summary: `Asset ${asset.assetTag} status changed to ${parsed.data.status}.`,
        before: { status: asset.status } as never,
        after: { status: parsed.data.status } as never,
        metadata: { reason: parsed.data.reason } as never,
      },
    });
  });

  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/assets");
  return success("Asset status updated.");
}

export async function disposeAssetAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requirePermissionOrThrow(PERMISSIONS.ASSET_DISPOSE);
  const assetId = String(formData.get("assetId") ?? "");
  const parsed = disposalSchema.safeParse(formToObject(formData));
  if (!parsed.success) return validationError(parsed.error);
  if (!assetId) return failure("Missing asset reference.");

  const asset = await prisma.asset.findFirst({ where: { AND: [{ id: assetId }, assetScopeWhere(user)] } });
  if (!asset) return failure("Asset not found or outside your access scope.");
  if (asset.status === "DISPOSED") return failure("This asset has already been disposed of.");

  const disposedAt = toDate(parsed.data.disposedAt) ?? new Date();
  await prisma.$transaction(async (tx) => {
    await tx.assetDisposal.create({
      data: {
        assetId,
        reason: parsed.data.reason,
        method: parsed.data.method,
        proceeds: parsed.data.proceeds ?? null,
        approvedById: user.id,
        disposedAt,
        notes: parsed.data.notes,
      },
    });
    await tx.assetAssignment.updateMany({
      where: { assetId, isCurrent: true },
      data: { isCurrent: false, status: "ENDED", endedAt: new Date() },
    });
    await tx.asset.update({
      where: { id: assetId },
      data: {
        status: "DISPOSED",
        disposedAt,
        disposalReason: parsed.data.reason,
        currentAssigneeId: null,
        updatedById: user.id,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actorName: user.name,
        action: "ASSET_DISPOSED",
        entityType: "Asset",
        entityId: assetId,
        summary: `Asset ${asset.assetTag} disposed of. Reason: ${parsed.data.reason}`,
        metadata: { method: parsed.data.method, proceeds: parsed.data.proceeds } as never,
      },
    });
  });

  if (asset.currentAssigneeId) {
    const assignee = await prisma.employeeProfile.findUnique({ where: { id: asset.currentAssigneeId }, select: { userId: true } });
    if (assignee) {
      await notifyUsers({
        userIds: [assignee.userId],
        type: "SYSTEM",
        title: "Assigned equipment retired",
        body: `${asset.name} (${asset.assetTag}) has been collected and removed from service.`,
        href: `/assets/${assetId}`,
        category: "ASSET",
        organisationId: user.organisation?.id,
      });
    }
  }

  revalidatePath(`/assets/${assetId}`);
  revalidatePath("/assets");
  return success("Asset disposed of and records retained.");
}
