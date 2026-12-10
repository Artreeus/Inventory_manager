import { ArrowDownRight, ArrowUpRight, Braces, Database, Download, Layers3 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import styles from "./docs-hero.module.css";

const layers = [
  { id: "architecture", icon: Layers3, label: "heroApplication", detail: "heroApplicationDetail" },
  { id: "api", icon: Braces, label: "heroApi", detail: "heroApiDetail" },
  { id: "erd", icon: Database, label: "heroDatabase", detail: "heroDatabaseDetail" },
] as const;

export async function DocsHero() {
  const t = await getTranslations("docs");

  return (
    <section className={styles.hero}>
      <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-5 pt-12 pb-10 sm:px-8 sm:pt-16 sm:pb-14 lg:grid-cols-[1.14fr_1fr] lg:gap-10 lg:py-16">
        <div className={styles.intro}>
          <p className="text-xs font-semibold text-[#a9eedc] sm:text-sm">{t("referenceLabel")}</p>
          <h1 className="mt-4 text-[clamp(2.35rem,5.6vw,4.4rem)] leading-[1.04] font-semibold tracking-[-0.055em] text-balance text-[#f1f5ff]">
            {t.rich("title", {
              accent: (chunks) => <span className={styles.accent}>{chunks}</span>,
            })}
          </h1>
          <p className="mt-5 max-w-[48ch] text-sm leading-7 text-[#bac7de] sm:text-base">{t("subtitle")}</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a href="#overview" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#a7f2d8] px-5 text-sm font-semibold text-[#112921] transition-colors hover:bg-[#cbfaeb] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a7f2d8]">
              {t("exploreLink")}
              <ArrowDownRight className="size-4" aria-hidden="true" />
            </a>
            <a href="/api/openapi" download="ict-ams-openapi.json" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-[#e0e9fd] transition-colors hover:text-[#a7f2d8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a7f2d8]">
              <Download className="size-4" aria-hidden="true" />
              {t("openApiLink")}
            </a>
          </div>
        </div>

        <nav aria-label={t("architectureLinks")} className={styles.map} data-docs-map>
          <div className={styles.rings} aria-hidden="true" />
          <div className={styles.track} aria-hidden="true" />
          <ul className={styles.layers}>
            {layers.map(({ id, icon: Icon, label, detail }) => (
              <li key={id} className={styles.layer}>
                <a href={`#${id}`} className={styles.node}>
                  <span className={styles.icon}><Icon className="size-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#eff4ff] sm:text-base">{t(label)}</span>
                    <span className="mt-0.5 block text-xs text-[#adbbd7]">{t(detail)}</span>
                  </span>
                  <ArrowUpRight className={styles.arrow} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
