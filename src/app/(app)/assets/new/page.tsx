import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { getAssetLookups } from "@/server/services/assets";
import { PageHeader } from "@/components/ui/page-header";
import { AssetForm } from "@/components/assets/asset-form";

export const metadata: Metadata = { title: "Register asset" };

export default async function NewAssetPage() {
  const user = await requirePermission(PERMISSIONS.ASSET_CREATE, "/assets/new");
  const t = await getTranslations("assets");
  const lookups = await getAssetLookups();

  return (
    <div className="space-y-4">
      <PageHeader title={t("newAsset")} description={t("registerSubtitle")} />
      <AssetForm
        mode="create"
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
