import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Brand } from "@/components/layout/brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata: Metadata = { title: "Reset password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const t = await getTranslations("auth");

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="flex items-center justify-between border-b border-border px-5 py-4 lg:px-8">
        <Brand />
        <div className="flex items-center gap-4">
          <Link href="/" className="text-[11px] text-muted hover:text-foreground">
            Public portal
          </Link>
          <LocaleSwitcher />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-5 py-12">
        {token && token.length >= 20 ? (
          <ResetForm token={token} />
        ) : (
          <div className="w-full max-w-[380px]">
            <h1 className="text-[21px] font-semibold tracking-tight">{t("resetInvalid")}</h1>
            <Link href="/forgot-password" className="mt-4 inline-block text-[12px] font-medium text-primary hover:underline">
              {t("forgotPassword")}
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
