import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";

const SENSITIVE_KEYS = /password|token|secret|hash|authorization|cookie|otp/i;

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 5) return "[truncated]";
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => sanitize(item, depth + 1));
  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.test(key)) continue;
      result[key] = sanitize(child, depth + 1);
    }
    return result;
  }
  return value;
}

export type AuditInput = {
  actorId?: string | null;
  actorName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary?: string;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
};

/**
 * Append-only audit trail. Failures are logged but never block the business
 * operation; callers that need transactional guarantees pass the Prisma
 * transaction client to `auditData` instead.
 */
export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    const h = await headers();
    const requestId = h.get("x-request-id") ?? crypto.randomUUID();
    const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorName: input.actorName ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        before: (sanitize(input.before) ?? undefined) as never,
        after: (sanitize(input.after) ?? undefined) as never,
        metadata: (sanitize(input.metadata) ?? undefined) as never,
        ipAddress: ip,
        userAgent: h.get("user-agent")?.slice(0, 500) ?? null,
        requestId,
      },
    });
  } catch (error) {
    console.error("[audit] failed to persist audit event", error);
  }
}

/** Builds audit data suitable for `prisma.auditLog.create` inside a transaction. */
export function auditCreateData(input: AuditInput) {
  return {
    actorId: input.actorId ?? null,
    actorName: input.actorName ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary,
    before: (sanitize(input.before) ?? undefined) as never,
    after: (sanitize(input.after) ?? undefined) as never,
    metadata: (sanitize(input.metadata) ?? undefined) as never,
  };
}
