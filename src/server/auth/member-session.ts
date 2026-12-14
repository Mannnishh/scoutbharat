import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { databaseUrl } from "@/db/connection";
import { academies, memberships, sessions, users, workspaces } from "@/db/schema";
import { getDb } from "@/server/data/db";
import { HttpError } from "@/server/data/http";
import { getAuth } from "./auth";
import { authOrigin } from "./config";
import { requireCsrf, signedValue } from "./demo-session";

export function memberAccountsEnabled() {
  if (process.env.VERCEL || !databaseUrl().startsWith("file:")) return false;
  return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(authOrigin()).hostname);
}

const formCookie = "scoutbharat-auth-form";
const formLifetimeMs = 10 * 60_000;

export function issueCredentialForm() {
  const nonce = `${Date.now()}.${randomUUID()}`;
  const secure = authOrigin().startsWith("https:") ? "; Secure" : "";
  return {
    csrfToken: signedValue("member-form", nonce),
    cookie: `${formCookie}=${nonce}; HttpOnly; SameSite=Strict; Path=/api/v1/account; Max-Age=600${secure}`,
  };
}

export function requireCredentialForm(headers: Headers) {
  const prefix = `${formCookie}=`;
  const matches = headers.get("cookie")?.split(";").map((part) => part.trim()).filter((part) => part.startsWith(prefix));
  const nonce = matches?.length === 1 ? matches[0].slice(prefix.length) : "";
  const age = Date.now() - Number(nonce.split(".")[0]);
  if (!/^\d{13}\.[\da-f-]{36}$/.test(nonce) || age < 0 || age >= formLifetimeMs) throw new HttpError(403, "invalid_csrf");
  requireCsrf(headers, signedValue("member-form", nonce));
}

export async function currentMember(db: Pick<ReturnType<typeof getDb>, "select">, actor: { userId: string; sessionId: string }) {
  const [record] = await db.select({
    userId: users.id, workspaceId: users.workspaceId, name: users.name, role: users.role,
    verificationState: users.verificationState, emailVerified: users.emailVerified,
    hub: memberships.hub, bracket: memberships.bracket,
    academyState: academies.verificationState, academyWorkspace: academies.workspaceId,
  }).from(users).innerJoin(memberships, eq(users.id, memberships.userId))
    .innerJoin(workspaces, and(eq(users.workspaceId, workspaces.id), eq(workspaces.mode, "restricted"), isNull(workspaces.expiresAt)))
    .innerJoin(sessions, and(eq(users.id, sessions.userId), eq(sessions.id, actor.sessionId), gt(sessions.expiresAt, new Date())))
    .leftJoin(academies, eq(users.academyId, academies.id))
    .where(and(eq(users.id, actor.userId), ne(users.verificationState, "revoked"), ne(users.role, "admin")));
  return record ?? null;
}

export async function resolveMemberSession(headers: Headers) {
  if (!headers.has("cookie") || !memberAccountsEnabled()) return null;
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;
  const sessionId = session.session.id;
  const record = await currentMember(getDb(), { userId: session.user.id, sessionId });
  return record && { ...record, sessionId, csrfToken: signedValue("member-csrf", sessionId) };
}

export type MemberSession = NonNullable<Awaited<ReturnType<typeof resolveMemberSession>>>;
