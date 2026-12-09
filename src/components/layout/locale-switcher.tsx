"use client";

import { useLocale } from "next-intl";
import { useTransition } from "react";
import { setLocaleAction } from "@/server/actions/locale";
import { LOCALES, type Locale } from "@/lib/constants";
import { cn } from "@/lib/utils";

const LABELS: Record<Locale, string> = { en: "EN", bn: "বাংলা" };

export function LocaleSwitcher({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  const locale = useLocale() as Locale;
  const [pending, startTransition] = useTransition();

  function change(next: Locale) {
    if (next === locale) return;
    startTransition(async () => {
      await setLocaleAction(next);
    });
  }

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-md border p-0.5 text-[11px]",
        inverse ? "border-white/15 bg-white/5" : "border-border bg-surface",
        className,
      )}
      role="group"
      aria-label="Language"
    >
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          disabled={pending}
          onClick={() => change(code)}
          className={cn(
            "rounded px-1.5 py-0.5 font-medium transition-colors disabled:opacity-50",
            locale === code
              ? inverse
                ? "bg-white text-[#0c1220]"
                : "bg-foreground text-surface"
              : inverse
                ? "text-white/60 hover:text-white"
                : "text-muted hover:text-foreground",
          )}
        >
          {LABELS[code]}
        </button>
      ))}
    </div>
  );
}
