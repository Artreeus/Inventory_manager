import Link from "next/link";
import { ShieldX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRoles } from "@/lib/permissions";
import { Button } from "@/components/ui/button";

export default async function ForbiddenPage() {
  const t = await getTranslations("forbidden");
  const user = await getSessionUser();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600">
        <ShieldX className="size-6" />
      </span>
      <p className="text-[11px] font-semibold uppercase tracking-widest text-muted">403</p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-2 text-[13px] leading-6 text-muted">{t("description")}</p>
      <Button className="mt-5" asChild>
        <Link href={user ? homeForRoles(user.roles) : "/login"}>{t("back")}</Link>
      </Button>
    </div>
  );
}
