import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSION_GROUPS, PERMISSIONS } from "@/lib/permissions";
import { listRolesWithPermissions } from "@/server/services/admin";
import { PageHeader } from "@/components/ui/page-header";
import { RolesMatrix } from "@/components/admin/roles-matrix";

export const metadata: Metadata = { title: "Roles & permissions" };

export default async function RolesPage() {
  await requirePermission(PERMISSIONS.ROLE_MANAGE, "/roles");
  const t = await getTranslations("rolesUi");
  const roles = await listRolesWithPermissions();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t("systemRole")}
        title={t("title")}
        description={t("subtitle")}
      />
      <RolesMatrix roles={roles} groups={PERMISSION_GROUPS} />
    </div>
  );
}
