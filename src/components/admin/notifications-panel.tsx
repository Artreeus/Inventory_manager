"use client";

import { useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, CheckCheck, Loader2 } from "lucide-react";
import { markNotificationsReadAction } from "@/server/actions/auth";
import { markNotificationReadAction, updateNotificationPreferenceAction } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function MarkAllReadButton({ disabled }: { disabled?: boolean }) {
  const tc = useTranslations("common");
  const t = useTranslations("notifications");
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const res = await markNotificationsReadAction();
      if (res.ok) toast.success(t("allRead"));
      else toast.error(res.message ?? tc("error"));
    });
  }

  return (
    <Button type="button" variant="secondary" size="sm" disabled={disabled || pending} onClick={handleClick}>
      {pending ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCheck className="size-3.5" />}
      {tc("markAllRead")}
    </Button>
  );
}

export function MarkOneReadButton({ id }: { id: string }) {
  const t = useTranslations("notifications");
  const [pending, startTransition] = useTransition();

  function handleClick() {
    const fd = new FormData();
    fd.set("id", id);
    startTransition(async () => {
      await markNotificationReadAction(fd);
    });
  }

  return (
    <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={handleClick}>
      {pending ? <Loader2 className="size-3 animate-spin" /> : <Check className="size-3" />}
      {t("markRead")}
    </Button>
  );
}

export function NotificationPreferenceForm({
  inAppEnabled,
  emailEnabled,
  smtpConfigured,
}: {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smtpConfigured: boolean;
}) {
  const t = useTranslations("notifications");
  const tc = useTranslations("common");
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateNotificationPreferenceAction(undefined, formData);
      if (res.ok) toast.success(t("saved"));
      else toast.error(res.message ?? tc("error"));
    });
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <label className="flex items-start gap-2.5 text-xs">
        <input type="checkbox" name="inAppEnabled" value="true" defaultChecked={inAppEnabled} className="mt-0.5 rounded border-border-strong" />
        <span>
          <Label className="block">{t("inApp")}</Label>
          <span className="text-[11px] text-muted">{t("preferenceHint")}</span>
        </span>
      </label>

      <label className="flex items-start gap-2.5 text-xs">
        <input
          type="checkbox"
          name="emailEnabled"
          value="true"
          defaultChecked={emailEnabled}
          disabled={!smtpConfigured}
          className="mt-0.5 rounded border-border-strong"
        />
        <span>
          <Label className="block">{t("email")}</Label>
          {!smtpConfigured ? <span className="text-[11px] text-amber-700">{t("emailUnavailable")}</span> : null}
        </span>
      </label>

      <Button type="submit" size="sm" variant="primary" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
        {tc("saveChanges")}
      </Button>
    </form>
  );
}
