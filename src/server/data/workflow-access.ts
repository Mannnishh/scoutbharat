import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import type { ZodType } from "zod";
import { auditLogs, guardianConsents, playerProfiles, workspaces } from "@/db/schema";
import { databaseUrl } from "@/db/connection";
import { authOrigin, authSecret } from "@/server/auth/config";
import { requireCsrf, requireCurrentActor, resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import type { getDb } from "./db";
import { HttpError, requireOrigin } from "./http";

export type WorkflowActor = NonNullable<Awaited<ReturnType<typeof resolveWorkspaceIdentity>>>;
type Role = WorkflowActor["role"];
type Db = ReturnType<typeof getDb>;
export type Reader = Pick<Db, "select">;
type Writer = Pick<Db, "insert">;
export const dayMs = 86_400_000;

function localAdminRequest(request: Request) {
  if (process.env.VERCEL || process.env.SCOUTBHARAT_LOCAL_ADMIN !== "1"
    || !["development", "test"].includes(process.env.NODE_ENV ?? "")) return false;
  const origin = authOrigin();
  return databaseUrl().startsWith("file:") && new URL(request.url).origin === origin
    && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);
}

export async function workflowActor(request: Request, roles: readonly Role[], write = false) {
  if (write) requireOrigin(request);
  const actor = await resolveWorkspaceIdentity(request.headers);
  if (!actor) throw new HttpError(401, "session_expired");
  if (!roles.includes(actor.role) || (actor.role === "admin" && !localAdminRequest(request))) throw new HttpError(403, "role_forbidden");
  if (write) requireCsrf(request.headers, actor.csrfToken);
  return actor;
}

export async function adminActor(request: Request) {
  if (!localAdminRequest(request)) throw new HttpError(404, "route_unavailable");
  return workflowActor(request, ["admin"], true);
}

export function validId(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new HttpError(404, "resource_unavailable");
  }
  return id;
}

export async function scopedProfile(db: Reader, actor: WorkflowActor, profileId: string) {
  await requireCurrentActor(db, actor);
  const [row] = await db.select({ profile: playerProfiles, consent: guardianConsents }).from(playerProfiles)
    .innerJoin(workspaces, and(eq(workspaces.id, playerProfiles.workspaceId), eq(workspaces.mode, "synthetic"),
      gt(workspaces.expiresAt, Date.now())))
    .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id), isNull(guardianConsents.revokedAt),
      eq(guardianConsents.guardianUserId, playerProfiles.guardianUserId)))
    .where(and(eq(playerProfiles.id, profileId), eq(playerProfiles.workspaceId, actor.workspaceId), isNull(playerProfiles.removedAt)));
  if (!row) throw new HttpError(404, "profile_unavailable");
  return row;
}

export async function workflowAudit(db: Writer, actor: Pick<WorkflowActor, "workspaceId" | "userId">, requestId: string,
  eventCode: string, targetKind: string, targetId: string | null, outcomeCode: string, previousDecisionId?: string | null) {
  const id = randomUUID();
  await db.insert(auditLogs).values({
    id, workspaceId: actor.workspaceId, actorUserId: actor.userId,
    requestId, eventCode, targetKind, targetId, outcomeCode, previousDecisionId, createdAt: Date.now(),
  });
  return id;
}

export function queryInput<T>(schema: ZodType<T>, url: URL) {
  const keys = [...url.searchParams.keys()];
  const result = schema.safeParse(Object.fromEntries(url.searchParams));
  if (!result.success || new Set(keys).size !== keys.length) throw new HttpError(400, "invalid_query");
  return result.data;
}

type OrderedRow = { id: string; order: number };

export function pageOf<T extends OrderedRow>(rows: T[], query: { cursor?: string; limit?: number }, scope: string) {
  const signature = (value: string) => createHmac("sha256", authSecret()).update(JSON.stringify([scope, value])).digest("base64url");
  let after: OrderedRow | undefined;
  if (query.cursor) {
    const [value, mac, extra] = query.cursor.split(".");
    const expected = signature(value);
    if (extra || !mac || mac.length !== expected.length || !/^[A-Za-z0-9_-]+$/.test(mac)
      || !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) throw new HttpError(400, "invalid_cursor");
    try {
      const [order, id] = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as [number, string];
      if (!Number.isFinite(order) || typeof id !== "string") throw new Error("Invalid position.");
      after = { order, id: validId(id) };
    } catch {
      throw new HttpError(400, "invalid_cursor");
    }
  }
  const compare = (a: OrderedRow, b: OrderedRow) => b.order - a.order || a.id.localeCompare(b.id);
  const remaining = rows.sort(compare).filter((row) => !after || compare(row, after) > 0);
  const limit = query.limit ?? 20;
  const data = remaining.slice(0, limit);
  const last = data.at(-1);
  if (!last || remaining.length <= limit) return { data };
  const value = Buffer.from(JSON.stringify([last.order, last.id])).toString("base64url");
  return { data, nextCursor: `${value}.${signature(value)}` };
}

export function listJson(data: unknown, nextCursor?: string) {
  return Response.json({ data, nextCursor }, { headers: { "cache-control": "private, no-store" } });
}
