import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { personas, personaDetails, type DemoSession, type Persona } from "@/contracts/demo";
import { academies, users, workspaces } from "@/db/schema";
import { getDb } from "@/server/data/db";
import { HttpError } from "@/server/data/http";
import { getAuth } from "./auth";
import { authSecret } from "./config";

function signedValue(context: string, id: string) {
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

export async function resolveWorkspaceIdentity(headers: Headers) {
  if (!headers.has("cookie")) return null;
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;
  const [record] = await getDb().select({
    role: users.role, userId: users.id, workspaceId: workspaces.id, expiresAt: workspaces.expiresAt,
    academyId: users.academyId, schoolUdiseCode: users.schoolUdiseCode,
    academyWorkspace: academies.workspaceId, academyVerification: academies.verificationState,
  }).from(users).innerJoin(workspaces, eq(users.workspaceId, workspaces.id))
    .leftJoin(academies, eq(users.academyId, academies.id))
    .where(and(eq(users.id, session.user.id), eq(users.verificationState, "verified"), eq(workspaces.mode, "synthetic")));
  if (!record?.expiresAt || record.expiresAt <= Date.now()) return null;
  if (record.role === "verified_scout"
    && (record.academyWorkspace !== record.workspaceId || record.academyVerification !== "verified")) return null;
  return { ...record, expiresAt: record.expiresAt, sessionId: session.session.id, csrfToken: signedValue("demo-csrf", session.session.id) };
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
