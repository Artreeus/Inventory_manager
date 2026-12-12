"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { loginAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type DemoAccount = { email: string; role: string };

export function LoginForm({
  next,
  demoAccounts,
  demoPassword,
}: {
  next?: string;
  demoAccounts: DemoAccount[];
  demoPassword?: string;
}) {
  const t = useTranslations("auth");
  const tr = useTranslations("roles");
  const [state, formAction, pending] = useActionState(loginAction, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function applyDemoAccount(account: string) {
    setEmail(account);
    setPassword(demoPassword ?? "");
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-[400px]"
    >
      <div className="mb-7">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted shadow-xs">
          <span className="relative flex size-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
          </span>
          Secure sign-in
        </div>
        <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t("loginTitle")}</h1>
        <p className="mt-1.5 text-[13px] leading-5 text-muted">{t("loginSubtitle")}</p>
      </div>

      <form action={formAction} className="space-y-4" noValidate>
        {next ? <input type="hidden" name="next" value={next} /> : null}

        {state && !state.ok && state.message ? (
          <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] leading-5 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200" role="alert">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            <span>{state.message}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="email" required>{t("email")}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              placeholder="name@organisation.gov.bd"
              className="pl-9"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(state?.fieldErrors?.email)}
              required
            />
          </div>
          {state?.fieldErrors?.email ? <p className="text-[11px] font-medium text-critical">{state.fieldErrors.email[0]}</p> : null}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" required>{t("password")}</Label>
            <Link href="/forgot-password" className="text-[11px] font-medium text-primary hover:underline">
              {t("forgotPassword")}
            </Link>
          </div>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••••"
              className="pl-9 pr-9"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(state?.fieldErrors?.password)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-foreground"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            </button>
          </div>
          {state?.fieldErrors?.password ? <p className="text-[11px] font-medium text-critical">{state.fieldErrors.password[0]}</p> : null}
        </div>

        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          {pending ? t("signingIn") : t("signIn")}
          {!pending ? <ArrowRight className="size-4" /> : null}
        </Button>
      </form>

      <p className="mt-4 text-center text-[11px] leading-4 text-muted">{t("securityNote")}</p>

      {demoAccounts.length > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
          className="mt-7 rounded-xl border border-dashed border-border-strong bg-surface-muted/60 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
              <Sparkles className="size-3 text-primary" />
              {t("demoTitle")}
            </p>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              One-click load
            </span>
          </div>
          <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
            {demoAccounts.map((account) => {
              const selected = email === account.email;
              return (
                <motion.button
                  key={account.email}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => applyDemoAccount(account.email)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-[11px] transition-colors",
                    selected
                      ? "border-primary/50 bg-primary/10 text-foreground shadow-xs"
                      : "border-border/70 bg-surface/80 text-muted hover:border-border-strong hover:bg-surface hover:text-foreground",
                  )}
                >
                  <span className="truncate font-medium">{tr(account.role)}</span>
                  {selected ? (
                    <Check className="size-3 shrink-0 text-primary" />
                  ) : (
                    <span className="shrink-0 font-mono text-[9.5px] opacity-65">Load</span>
                  )}
                </motion.button>
              );
            })}
          </div>
          <p className="mt-2.5 border-t border-border pt-2 text-[10px] leading-4 text-muted">
            {t("demoHint")}
          </p>
        </motion.div>
      ) : null}
    </motion.div>
  );
}
