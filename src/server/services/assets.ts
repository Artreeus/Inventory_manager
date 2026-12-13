import { pageFrom } from "@/lib/pagination";
import { AssetCondition, AssetStatus, MaintenanceStatus, TransferStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth/session";
import { assetScopeWhere } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { assetImageUrl } from "@/lib/asset-image";
import { mergeManufacturerOptions, mergeSupplierOptions } from "@/lib/constants";

export type AssetSearchParams = {
  q?: string;
  status?: string;
  condition?: string;
  categoryId?: string;
  wingId?: string;
  departmentId?: string;
  roomId?: string;
  employeeId?: string;
  brand?: string;
  manufacturer?: string;
  supplier?: string;
  warrantyExpiring?: string;
  page?: string;
  pageSize?: string;
  sort?: string;
  dir?: string;
  scope?: string;
};

export function assetWhereFrom(user: SessionUser, params: AssetSearchParams): Prisma.AssetWhereInput {
  const scope = assetScopeWhere(user);
  const filters: Prisma.AssetWhereInput[] = [scope];

  if (params.q?.trim()) {
    const q = params.q.trim();
    filters.push({
      OR: [
        { assetTag: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { serialNumber: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
        { model: { contains: q, mode: "insensitive" } },
        { manufacturer: { contains: q, mode: "insensitive" } },
        { supplier: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  if (params.status && Object.values(AssetStatus).includes(params.status as AssetStatus)) filters.push({ status: params.status as AssetStatus });
  if (params.condition && Object.values(AssetCondition).includes(params.condition as AssetCondition)) filters.push({ condition: params.condition as AssetCondition });
  if (params.categoryId) filters.push({ categoryId: params.categoryId });
  if (params.wingId) filters.push({ wingId: params.wingId });
  if (params.departmentId) filters.push({ departmentId: params.departmentId });
  if (params.roomId) filters.push({ roomId: params.roomId });
  if (params.employeeId) filters.push({ currentAssigneeId: params.employeeId });
  if (params.brand) filters.push({ brand: { contains: params.brand, mode: "insensitive" } });
  if (params.manufacturer?.trim()) {
    filters.push({ manufacturer: { equals: params.manufacturer.trim(), mode: "insensitive" } });
  }
  if (params.supplier?.trim()) {
    filters.push({ supplier: { equals: params.supplier.trim(), mode: "insensitive" } });
  }
  if (params.scope === "mine" && user.employee) filters.push({ currentAssigneeId: user.employee.id });
  if (params.scope === "wing" && user.employee) filters.push({ wingId: user.employee.wingId });

  if (params.warrantyExpiring === "true") {
    const now = new Date();
    filters.push({ warrantyEnd: { gte: now, lte: new Date(now.getTime() + 60 * 86_400_000) } });
  }
  return { AND: filters };
}

const SORT_KEYS = new Set(["assetTag", "name", "status", "purchaseDate", "purchasePrice", "warrantyEnd", "updatedAt"]);

export async function listAssets(user: SessionUser, params: AssetSearchParams) {
  const { page, pageSize } = pageFrom(params.page, params.pageSize);
  const where = assetWhereFrom(user, params);
  const sortKey = params.sort && SORT_KEYS.has(params.sort) ? params.sort : "updatedAt";
  const orderBy = { [sortKey]: params.dir === "asc" ? "asc" : "desc" } as Prisma.AssetOrderByWithRelationInput;

  const [rawItems, total, statusGroups] = await Promise.all([
    prisma.asset.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        assetTag: true,
        name: true,
        categoryId: true,
        brand: true,
        model: true,
        serialNumber: true,
        manufacturer: true,
        purchaseDate: true,
        purchasePrice: true,
        currency: true,
        warrantyStart: true,
        warrantyEnd: true,
        supplier: true,
        invoiceNumber: true,
        condition: true,
        status: true,
        wingId: true,
        departmentId: true,
        roomId: true,
        currentAssigneeId: true,
        ipAddress: true,
        macAddress: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        category: { select: { id: true, name: true, code: true, prefix: true } },
        wing: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        room: { select: { id: true, name: true, number: true } },
        currentAssignee: { select: { id: true, employeeCode: true, user: { select: { name: true } } } },
      },
    }),
    prisma.asset.count({ where }),
    prisma.asset.groupBy({ by: ["status"], where, _count: { _all: true } }),
  ]);

  const itemIds = rawItems.map((item) => item.id);
  const withImages = itemIds.length
    ? await prisma.asset.findMany({
        where: { id: { in: itemIds }, imageKey: { not: null } },
        select: { id: true },
      })
    : [];
  const imageIdSet = new Set(withImages.map((row) => row.id));

  const items = rawItems.map((item) => ({
    ...item,
    hasImage: imageIdSet.has(item.id),
    imageUrl: imageIdSet.has(item.id) ? assetImageUrl(item.id, item.updatedAt) : null,
  }));

  return {
    items,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    statusCounts: Object.fromEntries(statusGroups.map((g) => [g.status, g._count._all])) as Record<string, number>,
  };
}

export async function listAssetManufacturers(user: SessionUser): Promise<string[]> {
  const rows = await prisma.asset.findMany({
    where: { AND: [assetScopeWhere(user), { manufacturer: { not: null } }] },
    distinct: ["manufacturer"],
    select: { manufacturer: true },
    orderBy: { manufacturer: "asc" },
  });
  return rows
    .map((r) => r.manufacturer?.trim())
    .filter((name): name is string => Boolean(name));
}

export async function listAssetSuppliers(user: SessionUser): Promise<string[]> {
  const rows = await prisma.asset.findMany({
    where: { AND: [assetScopeWhere(user), { supplier: { not: null } }] },
    distinct: ["supplier"],
    select: { supplier: true },
    orderBy: { supplier: "asc" },
  });
  return rows
    .map((r) => r.supplier?.trim())
    .filter((name): name is string => Boolean(name));
}

export async function getAsset(user: SessionUser, id: string) {
  const asset = await prisma.asset.findFirst({
    where: { AND: [{ id }, assetScopeWhere(user)] },
    include: {
      category: true,
      subcategory: { select: { id: true, name: true } },
      wing: { select: { id: true, name: true, code: true } },
      department: { select: { id: true, name: true } },
      room: { select: { id: true, name: true, number: true, floor: true } },
      currentAssignee: {
        include: {
          user: { select: { id: true, name: true, email: true } },
          wing: { select: { name: true } },
          department: { select: { name: true } },
        },
      },
      assignments: {
        orderBy: { assignedAt: "desc" },
        take: 25,
        include: {
          employee: { include: { user: { select: { name: true } } } },
          assignedBy: { select: { name: true } },
          room: { select: { number: true } },
          wing: { select: { name: true } },
          department: { select: { name: true } },
        },
      },
      transfers: {
        orderBy: { requestedAt: "desc" },
        take: 20,
        include: {
          fromEmployee: { include: { user: { select: { name: true } } } },
          toEmployee: { include: { user: { select: { name: true } } } },
          fromWing: { select: { name: true } },
          toWing: { select: { name: true } },
          requestedBy: { select: { name: true } },
          approvedBy: { select: { name: true } },
        },
      },
      maintenance: {
        orderBy: { maintenanceDate: "desc" },
        take: 20,
        include: { technician: { select: { name: true } }, createdBy: { select: { name: true } } },
      },
      documents: { orderBy: { createdAt: "desc" }, include: { uploadedBy: { select: { name: true } } } },
      warranties: { orderBy: { endDate: "desc" } },
      disposals: { orderBy: { disposedAt: "desc" }, include: { approvedBy: { select: { name: true } } } },
      tickets: {
        orderBy: { submittedAt: "desc" },
        take: 10,
        include: { requester: { select: { name: true } }, category: { select: { name: true } } },
      },
    },
  });
  if (!asset) return null;
  const now = Date.now();
  const warrantyStatus: "expired" | "expiring" | "active" | null = asset.warrantyEnd
    ? asset.warrantyEnd.getTime() < now
      ? "expired"
      : asset.warrantyEnd.getTime() - now < 60 * 86_400_000
        ? "expiring"
        : "active"
    : null;
  const hasImage = Boolean(asset.imageKey);
  const imageUrl = hasImage ? assetImageUrl(asset.id, asset.updatedAt) : null;
  return { ...asset, imageKey: hasImage ? "stored" : null, hasImage, imageUrl, warrantyStatus };
}

export async function getAssetLookups(wingId?: string | null) {
  const [categories, wings, departments, rooms, employees, existingManufacturers, existingSuppliers] = await Promise.all([
    prisma.assetCategory.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.wing.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.department.findMany({ where: { isActive: true, ...(wingId ? { wingId } : {}) }, orderBy: { name: "asc" } }),
    prisma.room.findMany({
      where: { isActive: true },
      orderBy: { number: "asc" },
      include: { department: { select: { name: true } } },
    }),
    prisma.employeeProfile.findMany({
      where: { isActive: true, ...(wingId ? { wingId } : {}) },
      orderBy: { employeeCode: "asc" },
      include: { user: { select: { name: true, email: true } }, wing: { select: { name: true } }, department: { select: { name: true } } },
    }),
    prisma.asset.findMany({
      where: { manufacturer: { not: null } },
      distinct: ["manufacturer"],
      select: { manufacturer: true },
    }),
    prisma.asset.findMany({
      where: { supplier: { not: null } },
      distinct: ["supplier"],
      select: { supplier: true },
    }),
  ]);
  const manufacturers = mergeManufacturerOptions(existingManufacturers.map((row) => row.manufacturer));
  const suppliers = mergeSupplierOptions(existingSuppliers.map((row) => row.supplier));
  return { categories, wings, departments, rooms, employees, manufacturers, suppliers };
}

export async function listTransfers(user: SessionUser, params: { status?: string; page?: string; q?: string; scope?: string }) {
  const { page, pageSize } = pageFrom(params.page);
  const canApprove = hasPermission(user.permissions, PERMISSIONS.ASSET_TRANSFER_APPROVE);
  const filters: Prisma.AssetTransferWhereInput[] = [];

  if (!canApprove && !hasPermission(user.permissions, PERMISSIONS.ASSET_READ)) {
    filters.push({
      OR: [
        { asset: { is: assetScopeWhere(user) } },
        ...(user.employee ? [{ requestedById: user.id }] : []),
      ],
    });
  }
  if (params.status && Object.values(TransferStatus).includes(params.status as TransferStatus)) filters.push({ status: params.status as TransferStatus });
  if (params.q?.trim()) {
    const q = params.q.trim();
    filters.push({
      OR: [
        { asset: { is: { assetTag: { contains: q, mode: "insensitive" } } } },
        { asset: { is: { name: { contains: q, mode: "insensitive" } } } },
      ],
    });
  }
  if (params.scope === "mine" && user.employee) {
    filters.push({ OR: [{ fromEmployeeId: user.employee.id }, { toEmployeeId: user.employee.id }] });
  }

  const where: Prisma.AssetTransferWhereInput = filters.length ? { AND: filters } : {};
  const [items, total] = await Promise.all([
    prisma.assetTransfer.findMany({
      where,
      orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        asset: { select: { id: true, assetTag: true, name: true } },
        fromEmployee: { include: { user: { select: { name: true } } } },
        toEmployee: { include: { user: { select: { name: true } } } },
        fromWing: { select: { name: true } },
        toWing: { select: { name: true } },
        requestedBy: { select: { name: true } },
        approvedBy: { select: { name: true } },
      },
    }),
    prisma.assetTransfer.count({ where }),
  ]);
  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)), canApprove };
}

export async function listMaintenance(user: SessionUser, params: { q?: string; page?: string; status?: string }) {
  const { page, pageSize } = pageFrom(params.page);
  const where: Prisma.AssetMaintenanceWhereInput = { asset: { is: assetScopeWhere(user) } };
  if (params.status && Object.values(MaintenanceStatus).includes(params.status as MaintenanceStatus)) where.status = params.status as MaintenanceStatus;
  if (params.q?.trim()) {
    const q = params.q.trim();
    where.OR = [
      { problemDescription: { contains: q, mode: "insensitive" } },
      { asset: { is: { assetTag: { contains: q, mode: "insensitive" } } } },
      { asset: { is: { name: { contains: q, mode: "insensitive" } } } },
    ];
  }
  const [items, total, spend] = await Promise.all([
    prisma.assetMaintenance.findMany({
      where,
      orderBy: { maintenanceDate: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        asset: { select: { id: true, assetTag: true, name: true } },
        technician: { select: { name: true } },
        createdBy: { select: { name: true } },
      },
    }),
    prisma.assetMaintenance.count({ where }),
    prisma.assetMaintenance.aggregate({ where, _sum: { cost: true } }),
  ]);
  return { items, total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)), totalSpend: Number(spend._sum.cost ?? 0) };
}

export async function assetCategoriesWithCounts() {
  const [categories, services] = await Promise.all([
    prisma.assetCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { assets: true } } },
    }),
    prisma.serviceCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { tickets: true } } },
    }),
  ]);
  return { categories, services };
}

export async function transferTargets() {
  const [employees, wings, departments, rooms] = await Promise.all([
    prisma.employeeProfile.findMany({
      where: { isActive: true },
      orderBy: { employeeCode: "asc" },
      include: { user: { select: { name: true } }, department: { select: { name: true } }, wing: { select: { name: true } } },
    }),
    prisma.wing.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.department.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.room.findMany({ where: { isActive: true }, orderBy: { number: "asc" }, include: { department: { select: { name: true } } } }),
  ]);
  return { employees, wings, departments, rooms };
}
