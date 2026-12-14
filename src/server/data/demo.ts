import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { personas, personaDetails, type Persona } from "@/contracts/demo";
import { accounts, academies, apiRateLimits, auditLogs, guardianConsents, playerProfiles, sessions, users, workspaces } from "@/db/schema";
import { getAuth } from "@/server/auth/auth";
import { authOrigin } from "@/server/auth/config";
import { demoCredentials, resolveDemoSession, sessionProjection } from "@/server/auth/demo-session";
import { getDb } from "./db";
import { HttpError } from "./http";
import { demoSchool, seedProspects } from "./demo-prospects";

const day = 24 * 60 * 60 * 1000;

async function signIn(workspaceId: string, persona: Persona, expiresAt: number) {
  const response = await getAuth().api.signInEmail({
    body: demoCredentials(workspaceId, persona),
    headers: new Headers({ origin: authOrigin() }),
    asResponse: true,
  });
  if (!response.ok || !response.headers.getSetCookie().length) throw new HttpError(503, "session_unavailable");

  // Better Auth returns the session token internally. Find the new ID and never send the body to the browser.
  const result: { token: string; user: { id: string } } = await response.json();
  const [session] = await getDb().update(sessions).set({ expiresAt: new Date(expiresAt) })
    .where(and(eq(sessions.token, result.token), eq(sessions.userId, result.user.id)))
    .returning({ id: sessions.id });
  if (!session) throw new HttpError(503, "session_unavailable");
  return { response, sessionId: session.id, projection: sessionProjection(workspaceId, persona, expiresAt, session.id) };
}

export async function provisionDemo(requestId: string, initialPersona: Persona = "guardian") {
  const db = getDb();
  const now = Date.now();
  const date = new Date(now);
  const contestYear = new Date(now + 330 * 60_000).getUTCFullYear();
  const expiresAt = now + day;
  const workspaceId = randomUUID();
  const academyId = randomUUID();
  const profileId = randomUUID();
  const members = await Promise.all(personas.map(async (persona) => {
    const credentials = demoCredentials(workspaceId, persona);
    return { persona, id: randomUUID(), email: credentials.email, hash: await hashPassword(credentials.password) };
  }));
  const guardian = members.find((member) => member.persona === "guardian");
  const teacher = members.find((member) => member.persona === "teacher");
  if (!guardian || !teacher) throw new Error("Missing demo persona.");
  await db.transaction(async (tx) => {
    await tx.delete(workspaces).where(inArray(workspaces.id, tx.select({ id: workspaces.id }).from(workspaces)
      .where(and(eq(workspaces.mode, "synthetic"), lte(workspaces.expiresAt, now))).limit(12)));
    await tx.delete(apiRateLimits).where(inArray(apiRateLimits.key, tx.select({ key: apiRateLimits.key }).from(apiRateLimits)
      .where(lte(apiRateLimits.expiresAt, now)).limit(40)));
    await tx.insert(workspaces).values({ id: workspaceId, mode: "synthetic", createdAt: now, expiresAt });
    await tx.insert(academies).values({
      id: academyId, workspaceId, displayName: "Demo District Academy", verificationState: "verified", verifiedAt: now,
    });
    await tx.insert(users).values(members.map((member) => ({
      id: member.id, workspaceId, name: personaDetails[member.persona].label,
      email: member.email, role: personaDetails[member.persona].role, emailVerified: true,
      academyId: member.persona === "scout" ? academyId : null,
      schoolUdiseCode: member.persona === "teacher" ? demoSchool : null,
      verificationState: "verified" as const, verifiedAt: date, createdAt: date, updatedAt: date,
    })));
    await tx.insert(accounts).values(members.map((member) => ({
      id: randomUUID(), accountId: member.id, providerId: "credential", userId: member.id,
      password: member.hash, createdAt: date, updatedAt: date,
    })));
    await tx.insert(playerProfiles).values({
      id: profileId, workspaceId, guardianUserId: guardian.id, initials: "A.K.",
      dob: `${contestYear - 14}-01-01`, stateCode: "DEMO",
      position: "MID", visibility: "private", schoolUdiseCode: demoSchool, createdAt: now, updatedAt: now,
    });
    await tx.insert(guardianConsents).values({
      id: randomUUID(), profileId, guardianUserId: guardian.id, version: 1, noticeVersion: "contest-v1",
      methodCode: "synthetic_seed", captureAllowed: true, scoutShareAllowed: false, grantedAt: now,
    });
    await seedProspects(tx, { workspaceId, guardianId: guardian.id, teacherId: teacher.id, primaryId: profileId, now, year: contestYear });
    await tx.insert(auditLogs).values({
      id: randomUUID(), workspaceId, actorUserId: guardian.id, eventCode: "demo.workspace_created",
      targetKind: "workspace", targetId: workspaceId, outcomeCode: "success", requestId, createdAt: now,
    });
  });
  return signIn(workspaceId, initialPersona, expiresAt);
}

export async function switchPersona(current: NonNullable<Awaited<ReturnType<typeof resolveDemoSession>>>, persona: Persona, requestId: string) {
  const { workspaceId, expiresAt } = current.projection;
  const deadline = Date.parse(expiresAt);
  const db = getDb();
  const [target] = await db.select({ id: users.id, academyId: users.academyId }).from(users)
    .where(and(eq(users.workspaceId, workspaceId), eq(users.role, personaDetails[persona].role),
      eq(users.email, demoCredentials(workspaceId, persona).email), eq(users.verificationState, "verified")));
  if (!target || deadline <= Date.now()) throw new HttpError(404, "persona_unavailable");
  if (persona === "scout") {
    if (!target.academyId) throw new HttpError(404, "persona_unavailable");
    const [academy] = await db.select({ id: academies.id }).from(academies)
      .where(and(eq(academies.id, target.academyId), eq(academies.workspaceId, workspaceId), eq(academies.verificationState, "verified")));
    if (!academy) throw new HttpError(404, "persona_unavailable");
  }

  const next = await signIn(workspaceId, persona, deadline);
  try {
    await db.transaction(async (tx) => {
      const [used] = await tx.delete(sessions)
        .where(and(eq(sessions.id, current.sessionId), eq(sessions.userId, current.userId), gt(sessions.expiresAt, new Date())))
        .returning({ id: sessions.id });
      if (!used) throw new HttpError(401, "session_expired");
      await tx.insert(auditLogs).values({
        id: randomUUID(), workspaceId, actorUserId: current.userId, eventCode: "demo.persona_switched",
        targetKind: "persona", targetId: target.id, outcomeCode: "session_rotated", requestId, createdAt: Date.now(),
      });
    });
  } catch (error) {
    await db.delete(sessions).where(eq(sessions.id, next.sessionId));
    throw error;
  }
  return next;
}
