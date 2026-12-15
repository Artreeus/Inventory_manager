import Link from "next/link";
import { ArrowUp, ArrowUpRight, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Brand } from "@/components/layout/brand";

export async function PublicFooter({
  ctaHref,
  ctaLabel,
  docsLabel,
  appShort,
  footerNote,
  modelCount,
  endpointCount,
}: {
  ctaHref: string;
  ctaLabel: string;
  docsLabel: string;
  appShort: string;
  footerNote: string;
  modelCount?: number;
  endpointCount?: number;
}) {
  const [t, td] = await Promise.all([getTranslations("landing"), getTranslations("docs.sections")]);

  return (
    <footer className="relative overflow-hidden border-t border-white/[0.08] bg-[#06080f] text-white">
      <div className="arch-grid-dark pointer-events-none absolute inset-0 opacity-45" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-[560px] -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,rgba(93,119,245,0.14),transparent_70%)]" />

      <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-14">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-[1.55fr_1fr_1fr_1fr]">
          {/* 1. Brand & Institutional Assurance */}
          <div className="min-w-0 space-y-4">
            <Brand inverse href="/" subtitle={appShort} />
            <p className="max-w-sm text-xs leading-6 text-white/60">
              {footerNote}
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 font-mono text-[10.5px] text-white/80">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              <span>{t("footerStatus")}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-white/55">
              <span className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5">07 Wings</span>
              {typeof modelCount === "number" ? (
                <span className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5">
                  {modelCount} Models
                </span>
              ) : null}
              {typeof endpointCount === "number" ? (
                <span className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5">
                  {endpointCount} Endpoints
                </span>
              ) : null}
            </div>
          </div>

          {/* 2. Platform */}
          <div className="min-w-0 space-y-3">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#8ea2ff]">
              {t("footerPlatform")}
            </p>
            <ul className="space-y-2 text-xs text-white/65">
              <li>
                <Link href="/#ledger" className="transition-colors hover:text-white">
                  {t("navCapabilities")}
                </Link>
              </li>
              <li>
                <Link href="/#workflow" className="transition-colors hover:text-white">
                  {t("navWorkflow")}
                </Link>
              </li>
              <li>
                <Link href="/#roles" className="transition-colors hover:text-white">
                  {t("navAccess")}
                </Link>
              </li>
              <li>
                <Link href="/#architecture" className="transition-colors hover:text-white">
                  {t("navArchitecture")}
                </Link>
              </li>
              <li>
                <Link
                  href={ctaHref}
                  className="inline-flex items-center gap-1 font-medium text-white transition-colors hover:text-[#9db0ff]"
                >
                  <span>{ctaLabel}</span>
                  <ArrowUpRight className="size-3" />
                </Link>
              </li>
            </ul>
          </div>

          {/* 3. Documentation */}
          <div className="min-w-0 space-y-3">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#8ea2ff]">
              {t("footerDocs")}
            </p>
            <ul className="space-y-2 text-xs text-white/65">
              <li>
                <Link href="/docs#overview" className="transition-colors hover:text-white">
                  {td("overview")}
                </Link>
              </li>
              <li>
                <Link href="/docs#organisation" className="transition-colors hover:text-white">
                  {td("organisation")}
                </Link>
              </li>
              <li>
                <Link href="/docs#erd" className="transition-colors hover:text-white">
                  {td("erd")}
                </Link>
              </li>
              <li>
                <Link href="/docs#rbac" className="transition-colors hover:text-white">
                  {td("rbac")}
                </Link>
              </li>
              <li>
                <Link href="/docs#security" className="transition-colors hover:text-white">
                  {td("security")}
                </Link>
              </li>
            </ul>
          </div>

          {/* 4. Developer & Standards */}
          <div className="min-w-0 space-y-3">
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#8ea2ff]">
              {t("footerDeveloper")}
            </p>
            <ul className="space-y-2 text-xs text-white/65">
              <li>
                <Link href="/docs#api" className="transition-colors hover:text-white">
                  {docsLabel} · {t("navApi")}
                </Link>
              </li>
              <li>
                <a
                  href="/api/openapi"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11.5px] transition-colors hover:text-white"
                >
                  <span>OpenAPI 3.1 JSON</span>
                  <ArrowUpRight className="size-3" />
                </a>
              </li>
              <li>
                <Link href="/docs#deployment" className="transition-colors hover:text-white">
                  {td("deployment")}
                </Link>
              </li>
              <li>
                <a
                  href="/api/health"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11.5px] transition-colors hover:text-white"
                >
                  <span>/api/health</span>
                  <ArrowUpRight className="size-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Governance Bar */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-white/50">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-3.5 shrink-0 text-emerald-400" />
            <span>ICT-AMS · Enterprise ICT Asset &amp; Service Management</span>
          </div>
          <div className="flex items-center gap-4 font-mono">
            <span className="text-white/40">EN / বাংলা</span>
            <a
              href="#top"
              className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10.5px] text-white/75 transition-colors hover:bg-white/10 hover:text-white"
            >
              <span>{t("backToTop")}</span>
              <ArrowUp className="size-3" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
