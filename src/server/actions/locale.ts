"use server";

import { cookies } from "next/headers";
import { requireUserOrThrow } from "@/lib/auth/guards";
import { LOCALE_COOKIE, LOCALES, type Locale } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export async function setLocaleAction(locale: string): Promise<void> {
  if (!LOCALES.includes(locale as Locale)) return;
  const store = await cookies();
  store.set(LOCALE_COOKIE, locale, { path: "/", maxAge: 365 * 24 * 60 * 60, sameSite: "lax" });
  try {
    const user = await requireUserOrThrow();
    await prisma.user.update({ where: { id: user.id }, data: { locale } });
  } catch {
    // Public visitors can switch language without an account.
  }
}
