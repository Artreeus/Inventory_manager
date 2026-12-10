import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/api";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({ status: "ok", database: "up", timestamp: new Date().toISOString() });
  } catch {
    return NextResponse.json(
      { success: false, error: { code: "DB_UNAVAILABLE", message: "Database health check failed." } },
      { status: 503 },
    );
  }
}
