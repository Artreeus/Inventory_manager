import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ShieldAlert } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { homeForRoles, PERMISSION_GROUPS, ROLE_DEFINITIONS, ROLE_PERMISSIONS } from "@/lib/permissions";
import { GENERATED_ERD_MERMAID, GENERATED_SCHEMA_MODELS } from "@/lib/generated-erd";
import { API_ENDPOINTS } from "@/lib/openapi";
import { InfoBanner } from "@/components/ui/page-header";
import { PublicHeader } from "@/components/public/public-header";
import { PublicFooter } from "@/components/public/public-footer";
import { DocsPortal } from "@/components/docs/docs-portal";
import { DocsHero } from "@/components/docs/docs-hero";
import { DocsContents } from "@/components/docs/docs-contents";

export const metadata: Metadata = {
  title: "System Documentation",
  description: "Architecture, workflows, Prisma-generated ERD, RBAC matrix and REST API documentation for ICT-AMS.",
};

const SECTION_GROUPS = [
  {
    key: "platformGroup",
    entries: [
      { id: "overview", key: "overview" },
      { id: "organisation", key: "organisation" },
      { id: "asset-workflow", key: "assetWorkflow" },
      { id: "ticket-workflow", key: "ticketWorkflow" },
    ],
  },
  {
    key: "referenceGroup",
    entries: [
      { id: "architecture", key: "architecture" },
      { id: "erd", key: "erd" },
      { id: "dfd", key: "dfd" },
      { id: "rbac", key: "rbac" },
      { id: "security", key: "security" },
      { id: "api", key: "api" },
      { id: "deployment", key: "deployment" },
    ],
  },
] as const;

export default async function DocsPage() {
  const user = await getSessionUser();
  const t = await getTranslations("docs");
  const tl = await getTranslations("landing");
  const tc = await getTranslations("common");
  const destination = user ? homeForRoles(user.roles) : "/login";
  const contents = SECTION_GROUPS.map(({ key, entries }) => ({
    label: t(key),
    entries: entries.map(({ id, key }) => ({ id, label: t(`sections.${key}`) })),
  }));

  const roleMatrix = {
    roles: ROLE_DEFINITIONS.map((r) => ({
      key: r.key,
      name: r.name,
      description: r.description,
      permissionKeys: ROLE_PERMISSIONS[r.key],
    })),
    groups: PERMISSION_GROUPS.map((g) => ({
      module: g.module,
      label: g.label,
      permissions: g.permissions.map((p) => ({ key: p.key, name: p.name })),
    })),
  };

  return (
    <div id="top" className="min-h-dvh bg-background text-foreground">
      <PublicHeader
        ctaHref={destination}
        ctaLabel={user ? tl("ctaDashboard") : tl("ctaLogin")}
        docsLabel={tl("ctaDocs")}
        appShort={tc("appShort")}
        activePage="docs"
      />

      <main>
        <DocsHero />
        <div className="mx-auto grid max-w-7xl gap-5 px-5 pt-6 pb-12 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-12">
          <DocsContents title={t("tocTitle")} groups={contents} />
          <div className="min-w-0 space-y-8">
            <InfoBanner tone="neutral" icon={ShieldAlert} className="rounded-xl bg-surface px-4 py-3">
              {t("publicNotice")}
            </InfoBanner>
            <DocsPortal
              erdMermaid={GENERATED_ERD_MERMAID}
              schemaModels={GENERATED_SCHEMA_MODELS}
              roleMatrix={roleMatrix}
              endpoints={API_ENDPOINTS}
            />
          </div>
        </div>
      </main>

      <PublicFooter
        ctaHref={destination}
        ctaLabel={user ? tl("ctaDashboard") : tl("ctaLogin")}
        docsLabel={tl("ctaDocs")}
        appShort={tc("appShort")}
        footerNote={tl("footerNote")}
        modelCount={GENERATED_SCHEMA_MODELS.length}
        endpointCount={API_ENDPOINTS.length}
      />
    </div>
  );
}
