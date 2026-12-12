"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { forgotPasswordAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotForm() {
  const t = useTranslations("auth");
  const [state, formAction, pending] = useActionState(forgotPasswordAction, undefined);

  return (
    <div className="w-full max-w-[380px]">
      <h1 className="text-[21px] font-semibold tracking-tight">{t("forgotTitle")}</h1>
      <p className="mt-1.5 text-[13px] leading-5 text-muted">{t("forgotSubtitle")}</p>

      {state?.ok ? (
        <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-[12px] leading-5 text-emerald-900">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            <span>{state.message}</span>
          </div>
        </div>
      ) : (
        <form action={formAction} className="mt-6 space-y-4" noValidate>
          {state?.message ? (
            <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800" role="alert">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {state.message}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="email" required>{t("email")}</Label>
            <Input id="email" name="email" type="email" autoComplete="username" required aria-invalid={Boolean(state?.fieldErrors?.email)} />
            {state?.fieldErrors?.email ? <p className="text-[11px] text-critical">{state.fieldErrors.email[0]}</p> : null}
          </div>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("sendReset")}
          </Button>
        </form>
      )}

      <Link href="/login" className="mt-6 inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:underline">
        <ArrowLeft className="size-3.5" /> {t("backToLogin")}
      </Link>
    </div>
  );
}
