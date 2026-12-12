"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, LogOut } from "lucide-react";
import type { ActionState } from "@/lib/form";
import { changePasswordAction, revokeAllSessionsAction, updateProfileAction } from "@/server/actions/auth";
import { LOCALES, LOCALE_LABELS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileUpdateForm({
  name,
  phone,
  locale,
  timezone,
}: {
  name: string;
  phone: string | null;
  locale: string;
  timezone: string;
}) {
  const t = useTranslations("profile");
  const tc = useTranslations("common");
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const res = await updateProfileAction(undefined, formData);
      if (res.ok) toast.success(t("updated"));
      else toast.error(res.message ?? tc("error"));
    });
  }

  return (
    <form action={handleSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="prof-name" required>Name</Label>
          <Input id="prof-name" name="name" defaultValue={name} required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="prof-phone">Phone</Label>
          <Input id="prof-phone" name="phone" defaultValue={phone ?? ""} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="prof-locale">{tc("language")}</Label>
          <Select id="prof-locale" name="locale" defaultValue={locale}>
            {LOCALES.map((loc) => (
              <option key={loc} value={loc}>{LOCALE_LABELS[loc]}</option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label htmlFor="prof-tz" required>Timezone</Label>
          <Input id="prof-tz" name="timezone" defaultValue={timezone} required />
        </div>
      </div>
      <Button type="submit" size="sm" variant="primary" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
        {tc("saveChanges")}
      </Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const [state, setState] = useState<ActionState | undefined>(undefined);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await changePasswordAction(undefined, fd);
      setState(res);
      if (res.ok) {
        toast.success(t("passwordChanged"));
        form.reset();
      } else if (!res.fieldErrors) {
        toast.error(res.message ?? tc("error"));
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {state?.message && !state.ok ? (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{state.message}</p>
      ) : null}
      <div className="space-y-1">
        <Label htmlFor="cp-current" required>{t("currentPassword")}</Label>
        <Input id="cp-current" name="currentPassword" type="password" required />
        {state?.fieldErrors?.currentPassword ? <p className="text-[11px] text-critical">{state.fieldErrors.currentPassword[0]}</p> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cp-new" required>{t("newPassword")}</Label>
          <Input id="cp-new" name="password" type="password" minLength={10} required />
          {state?.fieldErrors?.password ? <p className="text-[11px] text-critical">{state.fieldErrors.password[0]}</p> : null}
        </div>
        <div className="space-y-1">
          <Label htmlFor="cp-confirm" required>{t("confirmPassword")}</Label>
          <Input id="cp-confirm" name="confirmPassword" type="password" minLength={10} required />
          {state?.fieldErrors?.confirmPassword ? <p className="text-[11px] text-critical">{state.fieldErrors.confirmPassword[0]}</p> : null}
        </div>
      </div>
      <p className="text-[11px] text-muted">{t("passwordHint")}</p>
      <Button type="submit" size="sm" variant="primary" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
        {t("changePassword")}
      </Button>
    </form>
  );
}

export function RevokeSessionsButton() {
  const t = useTranslations("profile");
  const [pending, startTransition] = useTransition();

  return (
    <form
      action={() => {
        startTransition(async () => {
          await revokeAllSessionsAction();
        });
      }}
    >
      <Button type="submit" size="sm" variant="danger" disabled={pending}>
        {pending ? <Loader2 className="size-3.5 animate-spin" /> : <LogOut className="size-3.5" />}
        {t("revokeSessions")}
      </Button>
    </form>
  );
}
