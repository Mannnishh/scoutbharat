import "server-only";
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import type { z, ZodError } from "zod";
import { gestureCodes, type BenchmarkCommand, type consentCommand } from "@/contracts/benchmarks";
import { auditLogs, captureChallenges, drillBenchmarks, guardianConsents, mutationReceipts, playerProfiles, trialApplications, workspaces } from "@/db/schema";
import { drills } from "@/db/schema/constants";
import { ageBand, percentile, protocolVersion, referenceVersion, type Drill } from "@/domain/benchmarks";
import { evaluateTrust } from "@/domain/trust";
import { requireCsrf, requireCurrentActor, resolveDemoSession } from "@/server/auth/demo-session";
import { getDb } from "./db";
import { HttpError, requireOrigin } from "./http";
import { consumeLimit } from "./rate-limit";

type Actor = NonNullable<Awaited<ReturnType<typeof resolveDemoSession>>>;
type Reader = Pick<ReturnType<typeof getDb>, "select">;

export function captureInputError(error: ZodError) {
  const issue = error.issues.length === 1 ? error.issues[0] : undefined;
  if (issue?.code === "invalid_value" && issue.path[0] === "protocolVersion") {
    return new HttpError(422, "unsupported_protocol");
  }
  if (issue?.path[0] === "rawValue" && ["custom", "too_small", "too_big"].includes(issue.code)) {
    return new HttpError(422, "invalid_measurement");
  }
  return new HttpError(400, "invalid_request");
}

export async function playerActor(request: Request, write = false) {
  if (write) requireOrigin(request);
  const actor = await resolveDemoSession(request.headers);
  if (!actor) throw new HttpError(401, "session_expired");
  if (write) {
    if (actor.projection.persona !== "guardian") throw new HttpError(403, "role_forbidden");
    requireCsrf(request.headers, actor.projection.csrfToken);
  }
  return actor;
}

function ownedProfile(actor: Actor, profileId: string) {
  return and(eq(playerProfiles.id, profileId), eq(playerProfiles.workspaceId, actor.projection.workspaceId),
    isNull(playerProfiles.removedAt),
    actor.projection.persona === "guardian" ? eq(playerProfiles.guardianUserId, actor.userId)
      : eq(playerProfiles.visibility, "scouts"));
}

async function profileWithConsent(db: Reader, actor: Actor, profileId: string) {
  if (actor.projection.persona === "teacher") throw new HttpError(403, "role_forbidden");
  const [row] = await db.select({ profile: playerProfiles, consent: guardianConsents, createdAt: workspaces.createdAt })
    .from(playerProfiles)
    .innerJoin(workspaces, and(eq(workspaces.id, playerProfiles.workspaceId),
      eq(workspaces.mode, "synthetic"), gt(workspaces.expiresAt, Date.now())))
    .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id),
      eq(guardianConsents.guardianUserId, playerProfiles.guardianUserId), isNull(guardianConsents.revokedAt)))
    .where(ownedProfile(actor, profileId));
  if (!row || (actor.projection.persona === "scout" && !row.consent.scoutShareAllowed)) {
    throw new HttpError(404, "passport_unavailable");
  }
  return row;
}

function bracket(dob: string, createdAt: number) {
  const year = new Date(createdAt + 330 * 60_000).getUTCFullYear();
  const band = ageBand(dob, `${year}-01-01`);
  if (!band) throw new HttpError(422, "age_band_unavailable");
  return band;
}

const scoreColumns = {
  id: drillBenchmarks.id, drill: drillBenchmarks.drill, ageBand: drillBenchmarks.ageBand,
  percentile: drillBenchmarks.percentile, tier: drillBenchmarks.tier, flags: drillBenchmarks.qualityFlagsJson,
  referenceVersion: drillBenchmarks.referenceVersion,
};

export async function readPassport(actor: Actor, profileId: string) {
  const db = getDb();
  const { profile, createdAt } = await profileWithConsent(db, actor, profileId);
  const guardian = actor.projection.persona === "guardian";
  const scores = await Promise.all(drills.map(async (drill) => {
    const [row] = await db.select(scoreColumns).from(drillBenchmarks)
      .where(and(eq(drillBenchmarks.profileId, profile.id), eq(drillBenchmarks.drill, drill)))
      .orderBy(desc(drillBenchmarks.createdAt), desc(drillBenchmarks.id)).limit(1);
    if (!row || (!guardian && row.tier === "flagged_retest")) return null;
    return { ...row, flags: guardian ? row.flags : [] };
  }));
  // Recheck the scoped projection after asynchronous score reads.
  const { consent } = await profileWithConsent(db, actor, profileId);
  return {
    id: profile.id, initials: profile.initials, stateCode: profile.stateCode, districtCode: profile.districtCode,
    position: profile.position, ageBand: bracket(profile.dob, createdAt), scores: scores.filter((row) => row !== null),
    ...(guardian ? { consent: { version: consent.version, captureAllowed: consent.captureAllowed,
      scoutShareAllowed: consent.scoutShareAllowed } } : {}),
  };
}

export async function ownDemoProfile(actor: Actor) {
  if (actor.projection.persona !== "guardian") return null;
  const [profile] = await getDb().select({ id: playerProfiles.id }).from(playerProfiles)
    .where(and(eq(playerProfiles.workspaceId, actor.projection.workspaceId),
      eq(playerProfiles.guardianUserId, actor.userId), eq(playerProfiles.stateCode, "DEMO"), isNull(playerProfiles.removedAt))).limit(1);
  return profile?.id ?? null;
}

export async function changeConsent(actor: Actor, profileId: string, command: z.infer<typeof consentCommand>, requestId: string) {
  return getDb().transaction(async (tx) => {
    await requireCaptureActor(tx, actor);
    const { profile, consent } = await profileWithConsent(tx, actor, profileId);
    if (consent.version !== command.expectedVersion) throw new HttpError(409, "consent_changed");
    if (!consent.captureAllowed) throw new HttpError(403, "consent_revoked");
    const now = Date.now();
    const [previous] = await tx.update(guardianConsents).set({ revokedAt: now })
      .where(and(eq(guardianConsents.id, consent.id), isNull(guardianConsents.revokedAt))).returning();
    if (!previous) throw new HttpError(409, "consent_changed");
    const version = consent.version + 1;
    const captureAllowed = command.action !== "withdraw";
    const scoutShareAllowed = command.action === "share";
    const visibility = scoutShareAllowed ? "scouts" : "private";
    await tx.insert(guardianConsents).values({ ...consent, id: randomUUID(), version, grantedAt: now,
      revokedAt: null, captureAllowed, scoutShareAllowed });
    await tx.update(playerProfiles).set({ visibility, updatedAt: now }).where(eq(playerProfiles.id, profile.id));
    if (command.action === "withdraw") await tx.delete(trialApplications).where(eq(trialApplications.profileId, profile.id));
    await tx.insert(auditLogs).values({ id: randomUUID(), workspaceId: actor.projection.workspaceId,
      actorUserId: actor.userId, eventCode: "player.consent_changed", targetKind: "profile",
      targetId: profile.id, outcomeCode: command.action, requestId, createdAt: now });
    return { version, captureAllowed, scoutShareAllowed, visibility };
  });
}

function requireCapture(consent: { captureAllowed: boolean; version: number }, expected = consent.version) {
  if (!consent.captureAllowed) throw new HttpError(403, "consent_revoked");
  if (consent.version !== expected) throw new HttpError(409, "consent_changed");
}

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function requireCaptureActor(db: Reader, actor: Actor) {
  return requireCurrentActor(db, { ...actor, workspaceId: actor.projection.workspaceId, role: "player_guardian" });
}

function challengeDigest(actor: Actor, consentVersion: number, nonce: string) {
  return digest(JSON.stringify([actor.sessionId, consentVersion, nonce]));
}

export async function issueChallenge(actor: Actor, profileId: string, drill: Drill, requestId: string) {
  const db = getDb();
  requireCapture((await profileWithConsent(db, actor, profileId)).consent);
  await consumeLimit(`capture:challenge:${profileId}`, 6, 10 * 60_000);
  const nonce = randomBytes(32).toString("base64url");
  const first = randomInt(gestureCodes.length);
  const second = (first + randomInt(1, gestureCodes.length)) % gestureCodes.length;
  const gestures = [gestureCodes[first], gestureCodes[second]];
  return db.transaction(async (tx) => {
    await requireCaptureActor(tx, actor);
    const { consent } = await profileWithConsent(tx, actor, profileId);
    requireCapture(consent);
    const now = Date.now();
    const id = randomUUID();
    const expiresAt = now + 5 * 60_000;
    await tx.insert(captureChallenges).values({ id, profileId, issuedTo: actor.userId, drill, protocolVersion,
      gestureCodesJson: gestures, nonceDigest: challengeDigest(actor, consent.version, nonce), expiresAt });
    await tx.insert(auditLogs).values({ id: randomUUID(), workspaceId: actor.projection.workspaceId,
      actorUserId: actor.userId, eventCode: "capture.challenge_issued", targetKind: "challenge",
      targetId: id, outcomeCode: "success", requestId, createdAt: now });
    return { id, nonce, gestures, expiresAt: new Date(expiresAt).toISOString() };
  });
}

export async function submitBenchmark(actor: Actor, profileId: string, mutationId: string, command: BenchmarkCommand, requestId: string) {
  const db = getDb();
  const payloadDigest = digest(JSON.stringify({ profileId, command }));
  const replay = async () => {
    const [existing] = await db.select({ ...scoreColumns, payloadDigest: drillBenchmarks.payloadDigest })
      .from(drillBenchmarks)
      .where(and(eq(drillBenchmarks.actorUserId, actor.userId), eq(drillBenchmarks.mutationId, mutationId)));
    if (!existing) return null;
    if (existing.payloadDigest !== payloadDigest) throw new HttpError(409, "idempotency_conflict");
    const { payloadDigest: _, ...data } = existing;
    void _;
    return { data, created: false };
  };
  await requireCaptureActor(db, actor);
  requireCapture((await profileWithConsent(db, actor, profileId)).consent, command.consentVersion);
  const previous = await replay();
  if (previous) return previous;
  await consumeLimit(`capture:benchmark:${profileId}`, 20, 24 * 60 * 60_000);
  try {
    return await db.transaction(async (tx) => {
      await requireCaptureActor(tx, actor);
      const { profile, consent, createdAt } = await profileWithConsent(tx, actor, profileId);
      requireCapture(consent, command.consentVersion);
      const [receipt] = await tx.select().from(mutationReceipts).where(and(
        eq(mutationReceipts.actorUserId, actor.userId), eq(mutationReceipts.operation, "benchmark"),
        eq(mutationReceipts.mutationId, mutationId)));
      if (receipt) {
        if (receipt.payloadDigest !== payloadDigest) throw new HttpError(409, "idempotency_conflict");
        const [data] = await tx.select(scoreColumns).from(drillBenchmarks).where(eq(drillBenchmarks.id, receipt.resourceId));
        if (data) return { data, created: false };
        throw new HttpError(409, "benchmark_unavailable");
      }
      const now = Date.now();
      if (command.supersedesId) {
        const eligibleTiers = command.captureMode === "online"
          ? (["flagged_retest", "offline_queued"] as const)
          : (["flagged_retest"] as const);
        const [target] = await tx.select({ id: drillBenchmarks.id }).from(drillBenchmarks).where(and(
          eq(drillBenchmarks.id, command.supersedesId), eq(drillBenchmarks.profileId, profileId),
          eq(drillBenchmarks.drill, command.drill), inArray(drillBenchmarks.tier, eligibleTiers)));
        if (!target) throw new HttpError(404, "benchmark_unavailable");
        const [replacement] = await tx.select({ id: drillBenchmarks.id }).from(drillBenchmarks)
          .where(eq(drillBenchmarks.supersedesId, target.id));
        if (replacement) throw new HttpError(409, "benchmark_superseded");
      }
      let challengeId: string | null = null;
      if (command.captureMode === "online") {
        const scope = and(eq(captureChallenges.id, command.challengeId), eq(captureChallenges.profileId, profileId),
          eq(captureChallenges.issuedTo, actor.userId), eq(captureChallenges.drill, command.drill),
          eq(captureChallenges.protocolVersion, command.protocolVersion),
          eq(captureChallenges.nonceDigest, challengeDigest(actor, consent.version, command.nonce)));
        const [challenge] = await tx.select({ id: captureChallenges.id }).from(captureChallenges).where(scope);
        if (!challenge) throw new HttpError(404, "challenge_unavailable");
        const [consumed] = await tx.update(captureChallenges).set({ consumedAt: now })
          .where(and(scope, isNull(captureChallenges.consumedAt), gt(captureChallenges.expiresAt, now)))
          .returning({ id: captureChallenges.id });
        if (!consumed) throw new HttpError(410, "challenge_expired_or_used");
        challengeId = consumed.id;
      }
      const { tier, flags } = evaluateTrust(command.captureMode, command.qualitySummary, challengeId !== null);
      const ageBand = bracket(profile.dob, createdAt);
      const id = randomUUID();
      const [data] = await tx.insert(drillBenchmarks).values({ id, profileId, actorUserId: actor.userId, mutationId, payloadDigest,
        drill: command.drill, rawValue: command.rawValue, ageBand, positionSnapshot: profile.position, protocolVersion,
        referenceVersion, consentVersion: consent.version, percentile: percentile(ageBand, command.drill, command.rawValue),
        tier, challengeId, supersedesId: command.supersedesId, qualityFlagsJson: flags, summaryJson: command.qualitySummary, createdAt: now })
        .returning(scoreColumns);
      await tx.insert(mutationReceipts).values({ actorUserId: actor.userId, operation: "benchmark", mutationId,
        payloadDigest, resourceId: id, expiresAt: Date.parse(actor.projection.expiresAt) });
      await tx.insert(auditLogs).values({ id: randomUUID(), workspaceId: actor.projection.workspaceId,
        actorUserId: actor.userId, eventCode: "capture.benchmark_saved", targetKind: "benchmark",
        targetId: id, outcomeCode: tier, requestId, createdAt: now });
      return { data, created: true };
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    // A concurrent same-key request can win before our transaction acquires its write lock.
    await requireCaptureActor(db, actor);
    requireCapture((await profileWithConsent(db, actor, profileId)).consent, command.consentVersion);
    const winner = await replay();
    if (winner) return winner;
    throw error;
  }
}
