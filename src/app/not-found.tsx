import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-[#f6f7f9] p-6 font-sans text-[#171a21]">
        <div className="w-full max-w-md rounded-lg border border-[#e4e7ec] bg-white px-6 py-12 text-center shadow-sm">
          <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full border border-[#e4e7ec] bg-[#f9fafb] text-[#667085]">
            <FileQuestion className="size-6" />
          </span>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#667085]">404</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">{t("title")}</h1>
          <p className="mt-2 text-[13px] leading-6 text-[#667085]">{t("description")}</p>
          <Button className="mt-5" asChild>
            <Link href="/dashboard">{t("back")}</Link>
          </Button>
        </div>
      </body>
    </html>
  );
}
