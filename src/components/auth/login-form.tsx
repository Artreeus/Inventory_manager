"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { loginAction } from "@/server/actions/auth";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type DemoAccount = { email: string; role: string };

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

const ROLE_DOT: Record<string, string> = {
  SUPER_ADMIN: "bg-[#b6c8ff]",
  ICT_ADMIN: "bg-[#88eddd]",
  TECHNICIAN: "bg-[#9af5d9]",
  WING_ADMIN: "bg-[#c5bbff]",
  EMPLOYEE: "bg-[#7dd3fc]",
  MANAGEMENT: "bg-[#a7f2d8]",
};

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
      initial={{ opacity: 0, y: 16, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.48, ease: EASE_OUT }}
      className="relative w-full max-w-[430px]"
    >
      {/* Subtle brand-matched periwinkle & mint ambient halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-[26px] bg-linear-to-tr from-[#6577ff]/18 via-transparent to-[#9af5d9]/16 opacity-80 blur-2xl dark:opacity-70"
      />

      {/* Crisp architectural glassmorphic card */}
      <div className="relative overflow-hidden rounded-2xl border border-border/90 bg-surface/92 p-6 shadow-[0_24px_65px_-20px_rgba(15,23,42,0.16)] backdrop-blur-xl dark:border-white/12 dark:bg-[#0d1326]/90 dark:shadow-[0_28px_80px_-20px_rgba(2,6,23,0.9)] sm:p-8">
        {/* Top periwinkle -> mint signature hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-linear-to-r from-[#b6c8ff]/80 via-[#c5bbff] to-[#9ee8e1]"
        />

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.06, ease: EASE_OUT }}
          className="mb-6"
        >
          <p className="mb-2.5 inline-flex items-center gap-2 text-[11px] font-medium text-primary dark:text-[#c2cdfb]">
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full bg-emerald-500 dark:bg-[#9af5d9] dark:shadow-[0_0_12px_#80efcbb3]"
            />
            Secure portal access
          </p>
          <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-foreground dark:text-[#f6f7ff]">
            {t("loginTitle")}
          </h1>
          <p className="mt-1.5 text-[13px] leading-5 text-muted dark:text-[#b8c1dc]">
            {t("loginSubtitle")}
          </p>
        </motion.div>

        {/* Form */}
        <form action={formAction} className="space-y-4" noValidate>
          {next ? <input type="hidden" name="next" value={next} /> : null}

          {state && !state.ok && state.message ? (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] leading-5 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
              role="alert"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{state.message}</span>
            </motion.div>
          ) : null}

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.12, ease: EASE_OUT }}
            className="space-y-1.5"
          >
            <Label htmlFor="email" required>{t("email")}</Label>
            <div className="group relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted transition-colors group-focus-within:text-primary dark:group-focus-within:text-[#a7f2d8]" />
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                placeholder="name@organisation.gov.bd"
                className="h-10 rounded-lg bg-surface pl-9.5 transition-all dark:border-white/14 dark:bg-[#080c1a]/80 dark:focus-visible:border-[#a7f2d8]/70 dark:focus-visible:ring-[#a7f2d8]/20"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(state?.fieldErrors?.email)}
                required
              />
            </div>
            {state?.fieldErrors?.email ? (
              <p className="text-[11px] font-medium text-critical">{state.fieldErrors.email[0]}</p>
            ) : null}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.18, ease: EASE_OUT }}
            className="space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <Label htmlFor="password" required>{t("password")}</Label>
              <Link
                href="/forgot-password"
                className="text-[11.5px] font-medium text-primary transition-colors hover:underline dark:text-[#b6c8ff] dark:hover:text-[#a7f2d8]"
              >
                {t("forgotPassword")}
              </Link>
            </div>
            <div className="group relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted transition-colors group-focus-within:text-primary dark:group-focus-within:text-[#a7f2d8]" />
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••••"
                className="h-10 rounded-lg bg-surface pl-9.5 pr-10 transition-all dark:border-white/14 dark:bg-[#080c1a]/80 dark:focus-visible:border-[#a7f2d8]/70 dark:focus-visible:ring-[#a7f2d8]/20"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(state?.fieldErrors?.password)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted transition-colors hover:bg-surface-muted hover:text-foreground dark:hover:bg-white/10 dark:hover:text-white"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {state?.fieldErrors?.password ? (
              <p className="text-[11px] font-medium text-critical">{state.fieldErrors.password[0]}</p>
            ) : null}
          </motion.div>

          {/* Signature landing-page mint pill CTA (dark) / crisp primary pill (light) */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.24, ease: EASE_OUT }}
            className="pt-1.5"
          >
            <motion.button
              type="submit"
              disabled={pending}
              whileHover={pending ? undefined : { y: -1 }}
              whileTap={pending ? undefined : { scale: 0.985 }}
              className="group relative inline-flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-primary px-6 text-[13.5px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(52,80,211,0.55)] transition-all hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 dark:bg-[#a7f2d8] dark:text-[#0f231f] dark:shadow-[0_0_26px_#89edc440] dark:hover:bg-[#c0f9e6] dark:focus-visible:ring-[#b5f8e2]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full"
              />
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>{pending ? t("signingIn") : t("signIn")}</span>
              {!pending ? <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-1" /> : null}
            </motion.button>
          </motion.div>
        </form>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] leading-4 text-muted dark:text-[#a7b3d2]">
          <ShieldCheck className="size-3.5 shrink-0 text-emerald-500 dark:text-[#9af5d9]" />
          <span>{t("securityNote")}</span>
        </div>

        {/* Brand-matched One-Click Role Switcher */}
        {demoAccounts.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.3, ease: EASE_OUT }}
            className="mt-6 rounded-xl border border-border/80 bg-surface-muted/60 p-3.5 dark:border-white/10 dark:bg-white/[0.03]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted dark:text-[#c2cdfb]">
                <Sparkles className="size-3 text-primary dark:text-[#9af5d9]" />
                {t("demoTitle")}
              </p>
              <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[9.5px] font-semibold text-primary dark:border-[#a7f2d8]/30 dark:bg-[#a7f2d8]/12 dark:text-[#a7f2d8]">
                One-click load
              </span>
            </div>

            <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
              {demoAccounts.map((account) => {
                const selected = email === account.email;
                const dot = ROLE_DOT[account.role] ?? "bg-primary";
                return (
                  <motion.button
                    key={account.email}
                    type="button"
                    whileHover={{ y: -1.5 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => applyDemoAccount(account.email)}
                    className={cn(
                      "relative flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] transition-all",
                      selected
                        ? "border-primary/50 bg-primary/10 text-foreground shadow-xs ring-1 ring-primary/20 dark:border-[#a7f2d8]/55 dark:bg-[#a7f2d8]/10 dark:text-[#f6f7ff] dark:ring-[#a7f2d8]/25"
                        : "border-border/75 bg-surface/90 text-muted hover:border-border-strong hover:bg-surface hover:text-foreground dark:border-white/8 dark:bg-white/[0.03] dark:text-[#b8c1dc] dark:hover:border-white/20 dark:hover:text-white",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={cn("size-1.5 shrink-0 rounded-full", dot)} />
                      <span className="truncate font-medium">{tr(account.role)}</span>
                    </span>
                    {selected ? (
                      <Check className="size-3.5 shrink-0 text-primary dark:text-[#a7f2d8]" />
                    ) : (
                      <span className="shrink-0 font-mono text-[9.5px] opacity-60">Load</span>
                    )}
                  </motion.button>
                );
              })}
            </div>
            <p className="mt-2.5 border-t border-border/70 pt-2 text-[10px] leading-4 text-muted dark:border-white/10 dark:text-[#a7b3d2]/80">
              {t("demoHint")}
            </p>
          </motion.div>
        ) : null}
      </div>
    </motion.div>
  );
}
