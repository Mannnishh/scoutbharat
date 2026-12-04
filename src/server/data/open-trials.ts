import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, gt, isNull, or } from "drizzle-orm";
import type { OpenTrialInput, TrialFilters } from "@/contracts/open-trials";
import { guardianConsents, openTrials, playerProfiles, trialApplications, workspaces } from "@/db/schema";
import { ageBand } from "@/domain/benchmarks";
import { hubs } from "@/domain/hubs";
import { requireCsrf, requireCurrentActor, resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import { currentMember, memberAccountsEnabled, resolveMemberSession, type MemberSession } from "@/server/auth/member-session";
import { getDb } from "./db";
import { HttpError, requireOrigin } from "./http";
import { consumeLimit } from "./rate-limit";
import { dayMs, type Reader, workflowAudit, type WorkflowActor } from "./workflow-access";

type TrialActor = (WorkflowActor & { mode: "guest" }) | (MemberSession & { mode: "member" });

export async function resolveTrialActor(headers: Headers): Promise<TrialActor | null> {
  const guest = await resolveWorkspaceIdentity(headers);
  if (guest) return { ...guest, mode: "guest" };
  const member = await resolveMemberSession(headers);
  return member && { ...member, mode: "member" };
}

export async function writeTrialActor(request: Request) {
  requireOrigin(request);
  const actor = await resolveTrialActor(request.headers);
  if (!actor) throw new HttpError(401, "session_expired");
  requireCsrf(request.headers, actor.csrfToken);
  return actor;
}

function visibleTrials(actor: TrialActor | null) {
  return or(
    eq(openTrials.audience, "sample"),
    memberAccountsEnabled() && actor?.mode !== "guest" ? eq(openTrials.audience, "open") : undefined,
    actor?.mode === "guest" ? and(eq(openTrials.audience, "guest"), eq(openTrials.workspaceId, actor.workspaceId)) : undefined,
  );
}

export function listOpenTrials(actor: TrialActor | null, filters: TrialFilters) {
  return getDb().select({
    id: openTrials.id, bracket: openTrials.bracket, position: openTrials.position, startsAt: openTrials.startsAt,
    hub: openTrials.hub, format: openTrials.format, sample: openTrials.audience,
  }).from(openTrials).where(and(
    visibleTrials(actor), gt(openTrials.startsAt, Date.now()),
    filters.state && eq(openTrials.stateCode, filters.state),
    filters.bracket && eq(openTrials.bracket, filters.bracket),
    filters.position && eq(openTrials.position, filters.position),
  )).orderBy(asc(openTrials.startsAt), asc(openTrials.id)).limit(50)
    .then((rows) => rows.map(({ sample, ...row }) => ({ ...row, sample: sample !== "open" })));
}

export function canPostTrial(actor: TrialActor | null) {
  if (!actor || (actor.role !== "coach_teacher" && actor.role !== "verified_scout")) return false;
  if (actor.mode === "guest") return true;
  return actor.verificationState === "verified" && actor.emailVerified && (
    actor.role === "coach_teacher" || (actor.academyState === "verified" && actor.academyWorkspace === actor.workspaceId)
  );
}

async function refreshActor(db: Reader, actor: TrialActor): Promise<TrialActor> {
  if (actor.mode === "guest") {
    await requireCurrentActor(db, actor);
    return actor;
  }
  const member = await currentMember(db, actor);
  if (!member || member.workspaceId !== actor.workspaceId) throw new HttpError(401, "session_expired");
  return { ...actor, ...member };
}

export async function postOpenTrial(actor: TrialActor, input: OpenTrialInput, requestId: string) {
  if (!canPostTrial(actor)) throw new HttpError(403, "trial_publisher_required");
  await consumeLimit(`trials:post:${actor.userId}`, 10, 60 * 60_000);
  const now = Date.now();
  const startsAt = Date.parse(input.startsAt);
  if (startsAt <= now || startsAt > now + 90 * dayMs) throw new HttpError(422, "trial_date_out_of_range");
  const hub = hubs.find(({ code }) => code === input.hub)!;
  const id = randomUUID();
  return getDb().transaction(async (tx) => {
    const current = await refreshActor(tx, actor);
    if (!canPostTrial(current)) throw new HttpError(403, "trial_publisher_required");
    await tx.insert(openTrials).values({
      id, workspaceId: current.workspaceId, createdBy: current.userId, audience: current.mode === "guest" ? "guest" : "open",
      hub: hub.code, stateCode: hub.state, bracket: input.bracket, position: input.position,
      format: input.format, startsAt, createdAt: now,
    });
    await workflowAudit(tx, current, requestId, "open_trial.posted", "open_trial", id, "success");
    return { id };
  });
}

async function applicationProfile(db: Reader, actor: TrialActor) {
  if (actor.role !== "player_guardian") return null;
  const [row] = await db.select({
    id: playerProfiles.id, position: playerProfiles.position, dob: playerProfiles.dob, createdAt: workspaces.createdAt,
    consentId: guardianConsents.id, captureAllowed: guardianConsents.captureAllowed, method: guardianConsents.methodCode,
  }).from(playerProfiles)
    .innerJoin(workspaces, eq(workspaces.id, playerProfiles.workspaceId))
    .leftJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id),
      eq(guardianConsents.guardianUserId, actor.userId), isNull(guardianConsents.revokedAt)))
    .where(and(eq(playerProfiles.guardianUserId, actor.userId), eq(playerProfiles.workspaceId, actor.workspaceId),
      isNull(playerProfiles.removedAt), actor.mode === "guest" ? eq(playerProfiles.stateCode, "DEMO") : undefined)).limit(1);
  if (!row) return null;
  const guestYear = new Date(row.createdAt + 330 * 60_000).getUTCFullYear();
  const bracket = actor.mode === "member" ? actor.bracket : ageBand(row.dob, `${guestYear}-01-01`);
  const consentId = (actor.mode === "member" ? row.method === "sample_guardian_confirmation" : row.captureAllowed)
    ? row.consentId : null;
  return { id: row.id, position: row.position, consentId, bracket };
}

export async function trialApplicant(actor: TrialActor | null, includeApplications = false) {
  if (!actor) return null;
  const db = getDb();
  const row = await applicationProfile(db, actor);
  if (!row) return null;
  const applications = includeApplications && row.consentId
    ? await db.select({ trialId: trialApplications.trialId }).from(trialApplications).where(eq(trialApplications.profileId, row.id))
    : [];
  return { position: row.position, bracket: row.bracket, hasConsent: !!row.consentId,
    applied: new Set(applications.map(({ trialId }) => trialId)) };
}

export async function applyToTrial(actor: TrialActor, id: string, requestId: string) {
  if (actor.role !== "player_guardian") throw new HttpError(403, "role_forbidden");
  await consumeLimit(`trials:apply:${actor.userId}`, 20, 60_000);
  return getDb().transaction(async (tx) => {
    const current = await refreshActor(tx, actor);
    if (current.role !== "player_guardian") throw new HttpError(403, "role_forbidden");
    const [trial] = await tx.select({ bracket: openTrials.bracket, position: openTrials.position }).from(openTrials)
      .where(and(visibleTrials(current), eq(openTrials.id, id), gt(openTrials.startsAt, Date.now())));
    if (!trial) throw new HttpError(404, "trial_unavailable");
    const profile = await applicationProfile(tx, current);
    if (!profile?.consentId) throw new HttpError(403, "consent_required");
    if (profile.bracket !== trial.bracket || profile.position !== trial.position) throw new HttpError(422, "trial_ineligible");
    const [inserted] = await tx.insert(trialApplications).values({
      id: randomUUID(), trialId: id, profileId: profile.id, consentId: profile.consentId, createdAt: Date.now(),
    }).onConflictDoNothing({ target: [trialApplications.profileId, trialApplications.trialId] })
      .returning({ id: trialApplications.id });
    if (inserted) {
      await workflowAudit(tx, current, requestId, "open_trial.applied", "trial_application", inserted.id, "success");
    }
    return { created: !!inserted };
  });
}
