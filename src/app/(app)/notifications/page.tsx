import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Bell, ExternalLink } from "lucide-react";
import { requirePermission } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/permissions";
import { listNotifications } from "@/server/services/admin";
import { formatRelativeTime } from "@/lib/format";
import { PageHeader, EmptyState } from "@/components/ui/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/ui/pagination";
import {
  MarkAllReadButton,
  MarkOneReadButton,
  NotificationPreferenceForm,
} from "@/components/admin/notifications-panel";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePermission(PERMISSIONS.NOTIFICATION_READ, "/notifications");
  const params = await searchParams;
  const unread = typeof params.unread === "string" ? params.unread : undefined;
  const page = typeof params.page === "string" ? params.page : undefined;

  const t = await getTranslations("notifications");
  const tc = await getTranslations("common");
  const locale = await getLocale();

  const data = await listNotifications(user, { unread, page });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t("unread", { count: data.unreadCount })}
        title={t("title")}
        description={t("subtitle")}
        actions={<MarkAllReadButton disabled={data.unreadCount === 0} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card>
          <div className="flex items-center gap-2 border-b border-border px-4 py-2.5 text-xs">
            <Link
              href="/notifications"
              className={`rounded-md px-2.5 py-1 font-medium ${!unread ? "bg-accent text-primary" : "text-muted hover:text-foreground"}`}
            >
              {tc("all")} ({data.total})
            </Link>
            <Link
              href="/notifications?unread=true"
              className={`rounded-md px-2.5 py-1 font-medium ${unread === "true" ? "bg-accent text-primary" : "text-muted hover:text-foreground"}`}
            >
              {t("unread", { count: data.unreadCount })}
            </Link>
          </div>
          <CardContent className="p-0">
            {data.items.length === 0 ? (
              <EmptyState icon={Bell} title={t("empty")} description={t("emptyHint")} />
            ) : (
              <>
                <ul className="divide-y divide-border">
                  {data.items.map((item) => (
                    <li key={item.id} className={`flex flex-wrap items-start justify-between gap-3 px-4 py-3 ${!item.readAt ? "bg-accent/25" : ""}`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {!item.readAt ? <span className="size-2 rounded-full bg-primary" /> : null}
                          <p className="text-[13px] font-medium text-foreground">{item.title}</p>
                          <Badge className="border-border bg-surface-muted text-[10px] text-muted">
                            {t.has(`types.${item.type}` as never) ? t(`types.${item.type}` as never) : item.category}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-muted">{item.body}</p>
                        <div className="mt-1.5 flex items-center gap-3 text-[11px] text-muted">
                          <span>{formatRelativeTime(item.createdAt, locale)}</span>
                          {item.href ? (
                            <Link href={item.href} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                              {tc("view")} <ExternalLink className="size-3" />
                            </Link>
                          ) : null}
                        </div>
                      </div>
                      {!item.readAt ? <MarkOneReadButton id={item.id} /> : null}
                    </li>
                  ))}
                </ul>
                <Pagination page={data.page} pageCount={data.pageCount} basePath="/notifications" query={{ unread }} />
              </>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>{t("preferences")}</CardTitle>
            <CardDescription>{t("preferenceHint")}</CardDescription>
          </CardHeader>
          <CardContent>
            <NotificationPreferenceForm
              inAppEnabled={data.preference.inAppEnabled}
              emailEnabled={data.preference.emailEnabled}
              smtpConfigured={data.smtpConfigured}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
