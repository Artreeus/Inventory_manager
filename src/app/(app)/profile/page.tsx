import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth/guards";
import { ROLE_BADGE_STYLES } from "@/lib/permissions";
import { getUserProfileData } from "@/server/services/admin";
import { formatDateTime } from "@/lib/format";
import { PageHeader, DetailList } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ChangePasswordForm,
  ProfileUpdateForm,
  RevokeSessionsButton,
} from "@/components/admin/profile-forms";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const sessionUser = await requireUser("/profile", { allowTemporaryPassword: true });
  const t = await getTranslations("profile");
  if (sessionUser.mustChangePassword) {
    const auth = await getTranslations("auth");
    return (
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <CardTitle>{auth("changePassword")}</CardTitle>
          <CardDescription>{auth("changeTemporaryPassword")}</CardDescription>
        </CardHeader>
        <CardContent><ChangePasswordForm /></CardContent>
      </Card>
    );
  }
  const tr = await getTranslations("roles");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const { user, sessions } = await getUserProfileData(sessionUser.id);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={user.email}
        title={t("title")}
        description={t("subtitle")}
      />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("personal")} &amp; {t("preferences")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ProfileUpdateForm
                name={user.name}
                phone={user.phone}
                locale={user.locale}
                timezone={user.timezone}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("security")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ChangePasswordForm />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("organisational")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {user.roles.map((r) => (
                  <Badge key={r.role.key} className={ROLE_BADGE_STYLES[r.role.key]}>
                    {tr(r.role.key)}
                  </Badge>
                ))}
              </div>
              <DetailList
                items={[
                  { label: t("employeeId"), value: user.employeeProfile?.employeeCode ?? "—" },
                  { label: t("wing"), value: user.employeeProfile?.wing.name ?? "—" },
                  { label: t("department"), value: user.employeeProfile?.department.name ?? "—" },
                  { label: t("room"), value: user.employeeProfile?.room ? `${user.employeeProfile.room.number} · ${user.employeeProfile.room.name}` : "—" },
                  { label: t("jobTitle"), value: user.employeeProfile?.jobTitle ?? "—" },
                  { label: t("lastSignIn"), value: user.lastLoginAt ? formatDateTime(user.lastLoginAt, locale) : tc("never") },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>{t("sessions")} ({sessions.length})</CardTitle>
                <CardDescription>{t("revokeHint")}</CardDescription>
              </div>
              <RevokeSessionsButton />
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {sessions.map((s) => (
                <div key={s.id} className="px-5 py-2.5 text-xs">
                  <p className="font-mono text-[11px] text-foreground">{s.ipAddress ?? "unknown"}</p>
                  <p className="truncate text-[11px] text-muted">{s.userAgent ?? "Browser session"}</p>
                  <p className="text-[10.5px] text-muted">{formatDateTime(s.lastUsedAt, locale)}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
