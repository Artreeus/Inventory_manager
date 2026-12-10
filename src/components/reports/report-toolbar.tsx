"use client";

import { useTranslations } from "next-intl";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReportToolbar({
  domain,
  type,
  query,
  canExport,
}: {
  domain: "assets" | "service";
  type: string;
  query: Record<string, string | undefined>;
  canExport: boolean;
}) {
  const tc = useTranslations("common");

  function exportHref(format: "csv" | "excel") {
    const params = new URLSearchParams({ domain, type, format });
    for (const [k, v] of Object.entries(query)) {
      if (v) params.set(k, v);
    }
    return `/api/reports/export?${params.toString()}`;
  }

  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      {canExport ? (
        <>
          <Button variant="secondary" size="sm" asChild>
            <a href={exportHref("csv")}>
              <Download className="size-3.5" /> {tc("exportCsv")}
            </a>
          </Button>
          <Button variant="secondary" size="sm" asChild>
            <a href={exportHref("excel")}>
              <FileSpreadsheet className="size-3.5" /> {tc("exportExcel")}
            </a>
          </Button>
        </>
      ) : null}
      <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
        <Printer className="size-3.5" /> {tc("print")}
      </Button>
    </div>
  );
}
