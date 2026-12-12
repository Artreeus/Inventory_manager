"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { resetPasswordAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ResetForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(resetPasswordAction, undefined);
  const [show, setShow] = useState(false);

  if (state?.ok) {
    return (
      <div className="w-full max-w-[380px]">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-[12px] leading-5 text-emerald-900">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <span>{state.message}</span>
          </div>
        </div>
        <Link href="/login" className="mt-5 inline-block text-[12px] font-medium text-primary hover:underline">
          {t("backToLogin")}
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[380px]">
      <h1 className="text-[21px] font-semibold tracking-tight">{t("resetTitle")}</h1>
      <p className="mt-1.5 text-[13px] text-muted">{t("passwordHint")}</p>
      <form action={formAction} className="mt-6 space-y-4" noValidate>
        <input type="hidden" name="token" value={token} />
        {state?.message ? (
          <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800" role="alert">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {state.message}
          </div>
        ) : null}
        <div className="space-y-1.5">
          <Label htmlFor="password" required>{t("newPassword")}</Label>
          <div className="relative">
            <Input id="password" name="password" type={show ? "text" : "password"} autoComplete="new-password" required className="pr-9" />
            <button type="button" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" onClick={() => setShow((v) => !v)} aria-label="Toggle password">
              {show ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
          {state?.fieldErrors?.password ? <p className="text-[11px] text-critical">{state.fieldErrors.password[0]}</p> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword" required>{t("confirmPassword")}</Label>
          <Input id="confirmPassword" name="confirmPassword" type={show ? "text" : "password"} autoComplete="new-password" required />
          {state?.fieldErrors?.confirmPassword ? <p className="text-[11px] text-critical">{state.fieldErrors.confirmPassword[0]}</p> : null}
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {t("resetPassword")}
        </Button>
      </form>
      <Link href="/login" className="mt-6 inline-block text-[12px] font-medium text-primary hover:underline">
        {t("backToLogin")}
      </Link>
    </div>
  );
}
