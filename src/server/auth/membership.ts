import "server-only";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { SignUp } from "@/contracts/membership";
import { accounts, academies, auditLogs, guardianConsents, memberships, playerProfiles, trialApplications, users, workspaces } from "@/db/schema";
import { hubs } from "@/domain/hubs";
import { getDb } from "@/server/data/db";
import { AUTH_BODY_BYTES, HttpError, readJson, requireOrigin } from "@/server/data/http";
import { consumeLimit, networkScope } from "@/server/data/rate-limit";
import { workflowAudit } from "@/server/data/workflow-access";
import type { ZodType } from "zod";
import { getAuth } from "./auth";
import { authOrigin } from "./config";
import { currentMember, memberAccountsEnabled, requireCredentialForm, type MemberSession } from "./member-session";

const sampleAge = { "U-13": 12, "U-15": 14, "U-17": 16, "U-19": 17 };

export async function credentialInput<T extends { email: string }>(request: Request, schema: ZodType<T>, action: "sign_up" | "sign_in") {
  if (!memberAccountsEnabled()) throw new HttpError(404, "route_unavailable");
  requireOrigin(request);
  requireCredentialForm(request.headers);
  const input = await readJson(request, schema, AUTH_BODY_BYTES);
  await consumeLimit(`member:${action}:network:${networkScope(request.headers)}`, action === "sign_up" ? 12 : 40, 15 * 60_000);
  await consumeLimit(`member:${action}:email:${input.email}`, action === "sign_up" ? 3 : 8, 15 * 60_000);
  if (request.headers.has("cookie") && await getAuth().api.getSession({ headers: request.headers })) {
    throw new HttpError(409, "session_active");
  }
  return input;
}

export async function registerMember(input: SignUp, requestId: string) {
  const now = Date.now();
  const date = new Date(now);
  const workspaceId = randomUUID();
  const userId = randomUUID();
  const role = input.role === "academy_scout" ? "verified_scout" : input.role;
  const academyId = input.role === "academy_scout" ? randomUUID() : null;
  const password = await hashPassword(input.password);
  await getDb().transaction(async (tx) => {
    await tx.insert(workspaces).values({ id: workspaceId, mode: "restricted", createdAt: now });
    if (input.role === "academy_scout") {
      await tx.insert(academies).values({
        id: academyId!, workspaceId, displayName: input.organization, verificationState: "pending",
      });
    }
    const [user] = await tx.insert(users).values({
      id: userId, workspaceId, name: input.displayName, email: input.email, role, academyId,
      verificationState: "pending", createdAt: date, updatedAt: date,
    }).onConflictDoNothing({ target: users.email }).returning({ id: users.id });
    if (!user) throw new HttpError(409, "account_unavailable");
    await tx.insert(accounts).values({
      id: randomUUID(), accountId: userId, userId, providerId: "credential", password, createdAt: date, updatedAt: date,
    });
    await tx.insert(memberships).values({
      userId, hub: input.hub, bracket: input.role === "player_guardian" ? input.bracket : null,
      organization: input.role === "player_guardian" ? null : input.organization,
    });
    if (input.role === "player_guardian") {
      const profileId = randomUUID();
      const hub = hubs.find(({ code }) => code === input.hub)!;
      const sampleYear = new Date(now + 330 * 60_000).getUTCFullYear() - sampleAge[input.bracket];
      await tx.insert(playerProfiles).values({
        id: profileId, workspaceId, guardianUserId: userId, initials: input.displayName, dob: `${sampleYear}-01-01`,
        stateCode: hub.state, districtCode: hub.district, position: input.position, visibility: "private", createdAt: now, updatedAt: now,
      });
      await tx.insert(guardianConsents).values({
        id: randomUUID(), profileId, guardianUserId: userId, version: 1, noticeVersion: "sample-account-v1",
        methodCode: "sample_guardian_confirmation", captureAllowed: false, scoutShareAllowed: false, grantedAt: now,
      });
    }
    await tx.insert(auditLogs).values({
      id: randomUUID(), workspaceId, actorUserId: userId, eventCode: "member.registered", targetKind: "workspace",
      targetId: workspaceId, outcomeCode: "success", requestId, createdAt: now,
    });
  });
}

export async function signInMember(input: { email: string; password: string }) {
  const [member] = await getDb().select({ id: users.id, state: users.verificationState, role: users.role }).from(users)
    .innerJoin(memberships, eq(users.id, memberships.userId)).where(eq(users.email, input.email));
  if (!member || member.state === "revoked" || member.role === "admin") {
    // Match the cost of a password check without authenticating guest credentials.
    await hashPassword(input.password);
    throw new HttpError(401, "invalid_credentials");
  }
  const response = await getAuth().api.signInEmail({
    body: { ...input, rememberMe: false }, headers: new Headers({ origin: authOrigin() }), asResponse: true,
  });
  if (response.status === 401 || response.status === 403) throw new HttpError(401, "invalid_credentials");
  if (!response.ok || !response.headers.getSetCookie().length) throw new HttpError(503, "session_unavailable");
  return response;
}

export async function withdrawMemberConsent(actor: MemberSession, requestId: string) {
  return getDb().transaction(async (tx) => {
    const current = await currentMember(tx, actor);
    if (!current) throw new HttpError(401, "session_expired");
    if (current.role !== "player_guardian") throw new HttpError(403, "role_forbidden");
    const now = Date.now();
    const profiles = tx.select({ id: playerProfiles.id }).from(playerProfiles)
      .where(and(eq(playerProfiles.guardianUserId, current.userId), eq(playerProfiles.workspaceId, current.workspaceId)));
    const [consent] = await tx.update(guardianConsents).set({ revokedAt: now })
      .where(and(eq(guardianConsents.guardianUserId, current.userId), isNull(guardianConsents.revokedAt),
        inArray(guardianConsents.profileId, profiles))).returning({ id: guardianConsents.id });
    if (!consent) return;
    await tx.delete(trialApplications).where(eq(trialApplications.consentId, consent.id));
    await workflowAudit(tx, current, requestId, "member.consent_withdrawn", "consent", consent.id, "success");
  });
}
