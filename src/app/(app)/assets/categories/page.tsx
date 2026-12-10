import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { assetCategoriesWithCounts } from "@/server/services/assets";
import { PageHeader } from "@/components/ui/page-header";
import { CategoryManager } from "@/components/categories/category-manager";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  await requirePermission(PERMISSIONS.CATEGORY_MANAGE, "/assets/categories");
  const t = await getTranslations("categories");
  const data = await assetCategoriesWithCounts();

  return (
    <div className="space-y-4">
      <PageHeader title={t("title")} description={t("subtitle")} />
      <CategoryManager
        assetCategories={data.categories.map((category) => ({
          id: category.id,
          name: category.name,
          code: category.code,
          prefix: category.prefix,
          description: category.description,
          isActive: category.isActive,
          sortOrder: category.sortOrder,
          count: category._count.assets,
        }))}
        serviceCategories={data.services.map((category) => ({
          id: category.id,
          name: category.name,
          code: category.code,
          description: category.description,
          defaultPriority: category.defaultPriority,
          isActive: category.isActive,
          sortOrder: category.sortOrder,
          count: category._count.tickets,
        }))}
      />
    </div>
  );
}
