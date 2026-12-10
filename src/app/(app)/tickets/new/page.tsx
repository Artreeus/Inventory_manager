import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth/guards";
import { getTicketLookups } from "@/server/services/tickets";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHeader } from "@/components/ui/page-header";
import { TicketForm } from "@/components/tickets/ticket-form";

export const metadata: Metadata = { title: "New service request" };

export default async function NewTicketPage() {
  const user = await requirePermission(PERMISSIONS.TICKET_CREATE, "/tickets/new");
  const t = await getTranslations("tickets");
  const lookups = await getTicketLookups(user);

  return (
    <div className="space-y-4">
      <PageHeader title={t("newTitle")} description={t("newSubtitle")} />
      <TicketForm
        categories={lookups.categories.map((category) => ({
          id: category.id,
          name: category.name,
          defaultPriority: category.defaultPriority,
          description: category.description,
        }))}
        assets={lookups.assets.map((asset) => ({
          id: asset.id,
          assetTag: asset.assetTag,
          name: asset.name,
          room: asset.room,
        }))}
        requesters={lookups.requesters.map((requester) => ({
          id: requester.id,
          employeeCode: requester.employeeCode,
          user: requester.user,
          department: requester.department,
        }))}
        canForOthers={lookups.canForOthers}
        defaultEmail={user.email}
        defaultPhone={user.employee ? "" : ""}
      />
    </div>
  );
}
