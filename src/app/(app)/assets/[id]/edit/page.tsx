import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { getAsset, getAssetLookups } from "@/server/services/assets";
import { PageHeader } from "@/components/ui/page-header";
import { AssetForm } from "@/components/assets/asset-form";

export const metadata: Metadata = { title: "Edit asset" };

function dateInput(value: Date | null | undefined) {
  return value ? value.toISOString().slice(0, 10) : undefined;
}

export default async function EditAssetPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePermission(PERMISSIONS.ASSET_UPDATE, "/assets");
  const { id } = await params;
  const t = await getTranslations("assets");
  const asset = await getAsset(user, id);
  if (!asset) notFound();

  const lookups = await getAssetLookups();

  return (
    <div className="space-y-4">
      <PageHeader eyebrow={asset.assetTag} title={t("editAsset")} description={asset.name} />
      <AssetForm
        mode="edit"
        assetId={asset.id}
        defaults={{
          name: asset.name,
          categoryId: asset.categoryId,
          brand: asset.brand ?? undefined,
          model: asset.model ?? undefined,
          serialNumber: asset.serialNumber ?? undefined,
          manufacturer: asset.manufacturer ?? undefined,
          purchaseDate: dateInput(asset.purchaseDate),
          purchasePrice: asset.purchasePrice ? String(asset.purchasePrice) : undefined,
          currency: asset.currency,
          warrantyStart: dateInput(asset.warrantyStart),
          warrantyEnd: dateInput(asset.warrantyEnd),
          supplier: asset.supplier ?? undefined,
          invoiceNumber: asset.invoiceNumber ?? undefined,
          condition: asset.condition,
          status: asset.status,
          wingId: asset.wingId ?? undefined,
          departmentId: asset.departmentId ?? undefined,
          roomId: asset.roomId ?? undefined,
          currentAssigneeId: asset.currentAssigneeId ?? undefined,
          ipAddress: asset.ipAddress ?? undefined,
          macAddress: asset.macAddress ?? undefined,
          specifications:
            typeof asset.specifications === "string"
              ? asset.specifications
              : asset.specifications &&
                  typeof asset.specifications === "object" &&
                  !Array.isArray(asset.specifications) &&
                  typeof (asset.specifications as Record<string, unknown>).summary === "string" &&
                  Object.keys(asset.specifications as Record<string, unknown>).length === 1
                ? String((asset.specifications as Record<string, unknown>).summary)
                : asset.specifications
                  ? JSON.stringify(asset.specifications, null, 2)
                  : undefined,
          description: asset.description ?? undefined,
          imageUrl: asset.imageUrl ?? undefined,
        }}
        categories={lookups.categories.map((category) => ({ id: category.id, name: category.name, code: category.code, prefix: category.prefix }))}
        manufacturers={lookups.manufacturers}
        suppliers={lookups.suppliers}
        wings={lookups.wings.map((wing) => ({ id: wing.id, name: wing.name }))}
        departments={lookups.departments.map((department) => ({ id: department.id, name: department.name, wingId: department.wingId }))}
        rooms={lookups.rooms.map((room) => ({ id: room.id, name: room.name, number: room.number, departmentId: room.departmentId }))}
        employees={lookups.employees.map((employee) => ({
          id: employee.id,
          employeeCode: employee.employeeCode,
          user: { name: employee.user.name },
          wingId: employee.wingId,
          department: { name: employee.department?.name ?? "—" },
        }))}
        canAssign={hasPermission(user.permissions, PERMISSIONS.ASSET_ASSIGN)}
      />
    </div>
  );
}
