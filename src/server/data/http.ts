import "server-only";
import { randomUUID } from "node:crypto";
import type { ZodError, ZodType } from "zod";
import { authOrigin } from "@/server/auth/config";

export const APP_BODY_BYTES = 32 * 1024;
export const AUTH_BODY_BYTES = 8 * 1024;

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, readonly retryAfter?: number) {
    super(code);
  }
}

export function requireOrigin(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (request.headers.get("origin") !== authOrigin() || (fetchSite && fetchSite !== "same-origin")) {
    throw new HttpError(403, "invalid_origin");
  }
}

export async function readJson<T>(request: Request, schema: ZodType<T>, limit = APP_BODY_BYTES,
  schemaError?: (error: ZodError) => HttpError) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json" || ![null, "identity"].includes(request.headers.get("content-encoding"))) {
    throw new HttpError(415, "unsupported_content_type");
  }
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > limit)) {
    throw new HttpError(413, "payload_too_large");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid_json");
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => undefined);
        throw new HttpError(413, "payload_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, total)));
  } catch {
    throw new HttpError(400, "invalid_json");
  }
  const validated = schema.safeParse(body);
  if (!validated.success) throw schemaError?.(validated.error) ?? new HttpError(400, "invalid_request");
  return validated.data;
}

export function json(data: unknown, status = 200, authResponse?: Response) {
  const headers = new Headers({ "cache-control": "private, no-store" });
  for (const cookie of authResponse?.headers.getSetCookie() ?? []) headers.append("set-cookie", cookie);
  return Response.json({ data }, { status, headers });
}

export async function handleRequest(run: (requestId: string) => Promise<Response>) {
  const requestId = randomUUID();
  try {
    return await run(requestId);
  } catch (error) {
    const failure = error instanceof HttpError ? error : new HttpError(503, "temporarily_unavailable");
    const headers = new Headers({ "cache-control": "private, no-store" });
    if (failure.retryAfter) headers.set("retry-after", String(failure.retryAfter));
    return Response.json({ error: { code: failure.code, requestId } }, { status: failure.status, headers });
  }
}
