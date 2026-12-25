import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { z } from "zod";

export function fail(status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 502 | 503, detail: string): never {
  throw new HTTPException(status, { message: detail });
}

export type Issue = { type: string; loc: (string | number)[]; msg: string };

/** Answered as 422 with a list of issues, the shape clients of this API already know. */
export class ValidationError extends Error {
  constructor(readonly issues: Issue[]) {
    super("Validation failed");
  }
}

export function validate<T>(schema: z.ZodType<T>, value: unknown, where: "body" | "path" | "query", name?: string): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new ValidationError(result.error.issues.map((issue) => ({
    type: issue.code ?? "invalid",
    loc: [where, ...(name ? [name] : []), ...issue.path.map((part) => (typeof part === "symbol" ? String(part) : part))],
    msg: issue.message,
  })));
}

export async function readBody<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  const text = await c.req.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ValidationError([{ type: "json_invalid", loc: ["body"], msg: "JSON decode error" }]);
  }
  return validate(schema, body, "body");
}

export const newId = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();

/** Builds "a = ?, b = ?" from the fields that were sent. Column names come from our schemas, never from the client. */
export function assignments(fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  return { sql: keys.map((key) => `${key} = ?`).join(", "), values: keys.map((key) => fields[key] ?? null) };
}
