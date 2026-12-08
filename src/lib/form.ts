import { z } from "zod";

export function formToObject(formData: FormData): Record<string, unknown> {
  const result: Record<string, unknown> = Object.create(null);
  for (const [rawKey, value] of formData.entries()) {
    if (typeof value !== "string") continue; // Files are handled explicitly.
    const key = rawKey.endsWith("[]") ? rawKey.slice(0, -2) : rawKey;
    if (key in result) {
      const existing = result[key];
      result[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
    } else {
      result[key] = value;
    }
  }
  return result;
}

export function parseFormData<T>(schema: z.ZodType<T>, formData: FormData): T {
  return schema.parse(formToObject(formData));
}

export type FieldErrors = Record<string, string[]>;

export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
  data?: Record<string, unknown>;
};

export function validationError(error: z.ZodError, message = "Please correct the highlighted fields."): ActionState {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  return { ok: false, message, fieldErrors };
}

export function failure(message: string): ActionState {
  return { ok: false, message };
}

export function success(message: string, data?: Record<string, unknown>): ActionState {
  return { ok: true, message, data };
}
