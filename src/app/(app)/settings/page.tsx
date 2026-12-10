import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Mail, ShieldCheck } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { getSystemSettingsData } from "@/server/services/admin";
import { PageHeader, InfoBanner } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  HolidaysManager,
  OrganisationSettingsForm,
  SlaPolicyRow,
} from "@/components/admin/settings-forms";

export const metadata: Metadata = { title: "System settings" };

export default async function SettingsPage() {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE, "/settings");
  const t = await getTranslations("settings");
  const data = await getSystemSettingsData();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t("organisation")}
        title={t("title")}
        description={t("subtitle")}
      />

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("organisation")} &amp; {t("numbering")}</CardTitle>
            <CardDescription>{t("workingTime")}</CardDescription>
          </CardHeader>
          <CardContent>
            <OrganisationSettingsForm
              organisation={data.organisation}
              assetPrefix={data.assetPrefix}
              ticketPrefix={data.ticketPrefix}
              workingHours={data.workingHours}
              maxUploadMb={data.maxUploadMb}
              uploadCeilingMb={data.uploadCeilingMb}
              autoCloseDays={data.autoCloseDays}
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("holidays")}</CardTitle>
              <CardDescription>{t("slaHint")}</CardDescription>
            </CardHeader>
            <CardContent>
              <HolidaysManager holidays={data.holidays} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="size-4 text-muted" /> {t("notifications")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-muted">
                <strong className="text-foreground">{t("smtpStatus")}:</strong>{" "}
                {data.smtpConfigured ? t("smtpConfigured") : t("smtpNotConfigured")}
              </p>
              <InfoBanner tone="neutral" icon={ShieldCheck}>
                <strong>{t("backup")}:</strong> {t("backupValue")}
              </InfoBanner>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("sla")}</CardTitle>
          <CardDescription>{t("slaHint")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {data.slaPolicies.map((policy) => (
            <SlaPolicyRow key={policy.priority} policy={policy} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
