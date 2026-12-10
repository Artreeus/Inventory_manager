import { NextResponse } from "next/server";
import { requirePermissionOrThrow } from "@/lib/auth/guards";
import { handleApiError } from "@/lib/api";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { buildCsv, buildExcelXml } from "@/lib/export";
import { getAssetReportData, getServiceReportData } from "@/server/services/reports";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await requirePermissionOrThrow(PERMISSIONS.REPORT_EXPORT);
    const url = new URL(request.url);
    const domain = url.searchParams.get("domain") === "service" ? "service" : "assets";
    const format = url.searchParams.get("format") === "excel" ? "excel" : "csv";
    const type = url.searchParams.get("type") ?? undefined;
    const params = {
      type,
      wingId: url.searchParams.get("wingId") ?? undefined,
      categoryId: url.searchParams.get("categoryId") ?? undefined,
      technicianId: url.searchParams.get("technicianId") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      priority: url.searchParams.get("priority") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    };

    if (domain === "assets") {
      if (!hasPermission(user.permissions, [PERMISSIONS.REPORT_ASSET, PERMISSIONS.ASSET_READ, PERMISSIONS.ASSET_READ_WING])) {
        return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Asset report export denied." } }, { status: 403 });
      }
    } else if (!hasPermission(user.permissions, [PERMISSIONS.REPORT_SERVICE, PERMISSIONS.REPORT_WING])) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Service report export denied." } }, { status: 403 });
    }

    const report =
      domain === "assets"
        ? await getAssetReportData(user, params)
        : await getServiceReportData(user, params);

    const slug = `${domain}-${type ?? "all"}-${new Date().toISOString().slice(0, 10)}`.replace(/[^a-z0-9_-]/gi, "_");

    if (format === "excel") {
      const xml = buildExcelXml(report.title, report.columns, report.rows);
      return new NextResponse(xml, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.ms-excel; charset=utf-8",
          "Content-Disposition": `attachment; filename="${slug}.xls"`,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      });
    }

    const csv = buildCsv(report.columns, report.rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}.csv"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
