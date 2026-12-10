import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/layout/brand";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { ForgotForm } from "@/components/auth/forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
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
        <ForgotForm />
      </main>
    </div>
  );
}
