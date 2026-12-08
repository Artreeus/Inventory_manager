import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError, type ZodType } from "zod";
import { AuthorizationError } from "@/lib/auth/guards";
import { pageFrom } from "@/lib/pagination";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export type ApiSuccess<T> = { success: true; data: T; meta?: Record<string, unknown> };
export type ApiFailure = {
  success: false;
  error: { code: string; message: string; details?: unknown; requestId?: string };
};

export function ok<T>(data: T, meta?: Record<string, unknown>, init?: ResponseInit) {
  return NextResponse.json<ApiSuccess<T>>({ success: true, data, ...(meta ? { meta } : {}) }, init);
}

export function created<T>(data: T) {
  return ok(data, undefined, { status: 201 });
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json<ApiFailure>(
    { success: false, error: { code, message, ...(details ? { details } : {}) } },
    { status },
  );
}

export function handleApiError(error: unknown) {
  const requestId = crypto.randomUUID();
  if (error instanceof ApiError) return fail(error.status, error.code, error.message, error.details);
  if (error instanceof AuthorizationError) {
    return fail(error.status, error.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", error.message);
  }
  if (error instanceof ZodError) {
    return fail(422, "VALIDATION_ERROR", "The submitted data is invalid.", zIssues(error));
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") return fail(409, "CONFLICT", "A record with these values already exists.");
    if (error.code === "P2003") return fail(422, "INVALID_REFERENCE", "A referenced record is unavailable or in use.");
    if (error.code === "P2025") return fail(404, "NOT_FOUND", "The requested record was not found.");
  }
  console.error(`[api:${requestId}]`, error);
  return fail(500, "INTERNAL_ERROR", "An unexpected error occurred. Reference: " + requestId);
}

export function zIssues(error: ZodError) {
  return error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message, code: issue.code }));
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const response = await boundedBody(request, 2 * 1024 * 1024);
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
  return schema.parse(body);
}

function boundedBody(request: Request, maxBytes: number) {
  const tooLarge = () => new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  if (Number(request.headers.get("content-length")) > maxBytes) throw tooLarge();

  let received = 0;
  const body = request.body?.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      received += chunk.byteLength;
      if (received > maxBytes) throw tooLarge();
      controller.enqueue(chunk);
    },
  }));
  return new Response(body, { headers: { "content-type": request.headers.get("content-type") ?? "" } });
}

export async function parseMultipart(request: Request, maxBytes: number) {
  const body = boundedBody(request, maxBytes);
  try {
    return await body.formData();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "INVALID_FORM_DATA", "Request body must be valid multipart form data.");
  }
}

export function pagination(searchParams: URLSearchParams, defaultSize = 20) {
  return pageFrom(searchParams.get("page"), searchParams.get("pageSize"), defaultSize);
}

export function metaFor(total: number, page: number, pageSize: number) {
  return {
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/** CSRF defence for cookie-authenticated mutating API requests. */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return; // Non-browser clients still require a valid session cookie.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    const originHost = new URL(origin).host;
    if (!host || originHost !== host) {
      throw new ApiError(403, "INVALID_ORIGIN", "Cross-origin request blocked.");
    }
  } catch {
    throw new ApiError(403, "INVALID_ORIGIN", "Cross-origin request blocked.");
  }
}
