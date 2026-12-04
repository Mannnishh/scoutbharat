import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { personas, personaDetails, type DemoSession, type Persona } from "@/contracts/demo";
import { academies, sessions, users, workspaces } from "@/db/schema";
import { getDb } from "@/server/data/db";
import { HttpError } from "@/server/data/http";
import { getAuth } from "./auth";
import { authSecret } from "./config";

export function signedValue(context: string, id: string) {
  return createHmac("sha256", authSecret()).update(JSON.stringify([context, id])).digest("base64url");
}

export function demoCredentials(workspaceId: string, persona: Persona) {
  return {
    email: `${persona}.${workspaceId}@scoutbharat.invalid`,
    password: signedValue(`demo-credential:${persona}`, workspaceId),
  };
}

export function sessionProjection(workspaceId: string, persona: Persona, expiresAt: number, sessionId: string): DemoSession {
  return { workspaceId, persona, expiresAt: new Date(expiresAt).toISOString(), csrfToken: signedValue("demo-csrf", sessionId) };
}

export function requireCsrf(headers: Headers, expected: string) {
  const token = headers.get("x-csrf-token");
  if (!token || token.length !== expected.length || !/^[A-Za-z0-9_-]+$/.test(token)
    || !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) {
    throw new HttpError(403, "invalid_csrf");
  }
}

async function currentIdentity(db: Pick<ReturnType<typeof getDb>, "select">, userId: string, sessionId: string) {
  const now = Date.now();
  const [record] = await db.select({
    role: users.role, userId: users.id, workspaceId: workspaces.id, expiresAt: workspaces.expiresAt,
    academyId: users.academyId, schoolUdiseCode: users.schoolUdiseCode,
    academyWorkspace: academies.workspaceId, academyVerification: academies.verificationState,
  }).from(users).innerJoin(workspaces, eq(users.workspaceId, workspaces.id))
    .innerJoin(sessions, and(eq(sessions.userId, users.id), eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date(now))))
    .leftJoin(academies, eq(users.academyId, academies.id))
    .where(and(eq(users.id, userId), eq(users.verificationState, "verified"), eq(workspaces.mode, "synthetic"),
      gt(workspaces.expiresAt, now)));
  if (!record || record.expiresAt === null) return null;
  if (record.role === "verified_scout"
    && (record.academyWorkspace !== record.workspaceId || record.academyVerification !== "verified")) return null;
  return { ...record, expiresAt: record.expiresAt };
}

export async function requireCurrentActor(db: Pick<ReturnType<typeof getDb>, "select">, actor: {
  userId: string; sessionId: string; workspaceId: string; role: string; academyId?: string | null; schoolUdiseCode?: string | null;
}) {
  const current = await currentIdentity(db, actor.userId, actor.sessionId);
  if (!current || current.workspaceId !== actor.workspaceId || current.role !== actor.role
    || (actor.academyId !== undefined && current.academyId !== actor.academyId)
    || (actor.schoolUdiseCode !== undefined && current.schoolUdiseCode !== actor.schoolUdiseCode)) {
    throw new HttpError(401, "session_expired");
  }
}

export async function resolveWorkspaceIdentity(headers: Headers) {
  if (!headers.has("cookie")) return null;
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;
  const sessionId = session.session.id;
  const record = await currentIdentity(getDb(), session.user.id, sessionId);
  return record && { ...record, sessionId, csrfToken: signedValue("demo-csrf", sessionId) };
}

export async function resolveDemoSession(headers: Headers) {
  const record = await resolveWorkspaceIdentity(headers);
  if (!record) return null;
  const persona = personas.find((value) => personaDetails[value].role === record.role);
  if (!persona) return null;
  return {
    userId: record.userId,
    sessionId: record.sessionId,
    projection: sessionProjection(record.workspaceId, persona, record.expiresAt, record.sessionId),
  };
}
