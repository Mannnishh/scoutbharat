import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { sql } from "drizzle-orm";
import { apiRateLimits } from "@/db/schema";
import { authSecret } from "@/server/auth/config";
import { getDb } from "./db";
import { HttpError } from "./http";

export function networkScope(headers: Headers) {
  // Vercel supplies this header. Local installations use one shared bucket.
  const peer = process.env.VERCEL === "1" ? headers.get("x-vercel-forwarded-for")?.trim() : undefined;
  return peer && isIP(peer) ? peer : "shared";
}

export async function consumeLimit(scope: string, maximum: number, windowMs: number, now = Date.now()) {
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const expiresAt = windowStart + windowMs;
  const key = createHmac("sha256", authSecret()).update(JSON.stringify(["rate", scope, windowMs, windowStart])).digest("hex");
  const [entry] = await getDb().insert(apiRateLimits).values({ key, windowStart, expiresAt, count: 1 })
    .onConflictDoUpdate({
      target: apiRateLimits.key,
      set: { count: sql`${apiRateLimits.count} + 1` },
      setWhere: sql`${apiRateLimits.count} < ${maximum}`,
    }).returning({ count: apiRateLimits.count });
  if (!entry) throw new HttpError(429, "rate_limited", Math.max(1, Math.ceil((expiresAt - now) / 1000)));
}
