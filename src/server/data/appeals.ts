import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import type { z } from "zod";
import type { adminBenchmarkCommand, adminEndorsementCommand, appealAction, appealCommand } from "@/contracts/workflows";
import { appeals, auditLogs, drillBenchmarks, endorsements, playerProfiles, trialInvites, users } from "@/db/schema";
import { getDb } from "./db";
import { HttpError } from "./http";
import { consumeLimit } from "./rate-limit";
import { pageOf, scopedProfile, workflowAudit, type Reader, type WorkflowActor } from "./workflow-access";

type AppealTarget = "benchmark" | "endorsement";
type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

function targetColumn(target: AppealTarget) {
  return target === "benchmark" ? appeals.benchmarkId : appeals.endorsementId;
}

async function disputedDecision(db: Reader, actor: WorkflowActor, target: AppealTarget, id: string, decisionId: string | null) {
  if (!decisionId) return null;
  const [record] = await db.select({ actorUserId: auditLogs.actorUserId, outcomeCode: auditLogs.outcomeCode,
    previousDecisionId: auditLogs.previousDecisionId }).from(auditLogs)
    .where(and(eq(auditLogs.id, decisionId), eq(auditLogs.workspaceId, actor.workspaceId),
      eq(auditLogs.targetKind, target), eq(auditLogs.targetId, id),
      eq(auditLogs.eventCode, target === "benchmark" ? "benchmark.flagged" : "endorsement.adjudicated")));
  if (!record) throw new HttpError(409, "disputed_decision_unavailable");
  return record;
}

export async function listAppeals(actor: WorkflowActor, query: { cursor?: string; limit?: number }, requestId: string) {
  const db = getDb();
  const rows = await db.select({ id: appeals.id, initials: playerProfiles.initials, status: appeals.status, reason: appeals.reasonCode,
    resolution: appeals.resolutionCode, order: appeals.createdAt }).from(appeals)
    .innerJoin(playerProfiles, eq(playerProfiles.id, appeals.profileId))
    .where(and(eq(playerProfiles.workspaceId, actor.workspaceId), isNull(playerProfiles.removedAt),
      actor.role === "admin" ? undefined : and(eq(playerProfiles.guardianUserId, actor.userId), eq(appeals.openedBy, actor.userId))));
  const page = pageOf(rows, query, `appeals:${actor.workspaceId}:${actor.userId}`);
  if (actor.role === "admin") await workflowAudit(db, actor, requestId, "appeal.admin_list", "workspace", actor.workspaceId, "success");
  return { ...page, data: page.data.map(({ order, ...row }) => { void order; return row; }) };
}

export async function appealOptions(actor: WorkflowActor) {
  const db = getDb();
  const owned = and(eq(playerProfiles.workspaceId, actor.workspaceId),
    eq(playerProfiles.guardianUserId, actor.userId), isNull(playerProfiles.removedAt));
  const [benchmarks, attested] = await Promise.all([
    db.select({ id: drillBenchmarks.id, profileId: playerProfiles.id, initials: playerProfiles.initials, drill: drillBenchmarks.drill })
      .from(drillBenchmarks).innerJoin(playerProfiles, eq(playerProfiles.id, drillBenchmarks.profileId))
      .where(and(owned, eq(drillBenchmarks.tier, "flagged_retest"))).limit(30),
    db.select({ id: endorsements.id, profileId: playerProfiles.id, initials: playerProfiles.initials, pathway: endorsements.pathway })
      .from(endorsements).innerJoin(playerProfiles, eq(playerProfiles.id, endorsements.profileId))
      .where(and(owned, or(eq(endorsements.state, "suspended"), eq(endorsements.state, "revoked"),
        eq(endorsements.gradeConsistency, "mismatch")))).limit(30),
  ]);
  return { benchmarks, attested };
}

async function appealTarget(db: Reader, profileId: string, benchmarkId?: string | null, endorsementId?: string | null) {
  if (benchmarkId) {
    const [record] = await db.select().from(drillBenchmarks)
      .where(and(eq(drillBenchmarks.id, benchmarkId), eq(drillBenchmarks.profileId, profileId)));
    if (!record) throw new HttpError(404, "appeal_target_unavailable");
    return { kind: "benchmark" as const, id: record.id, decisionId: record.disputedDecisionId,
      involvedUserId: record.actorUserId, disputed: record.tier === "flagged_retest", gradeDispute: false };
  }
  if (!endorsementId) throw new HttpError(404, "appeal_target_unavailable");
  const [record] = await db.select().from(endorsements)
    .where(and(eq(endorsements.id, endorsementId), eq(endorsements.profileId, profileId)));
  if (!record) throw new HttpError(404, "appeal_target_unavailable");
  return { kind: "endorsement" as const, id: record.id, decisionId: record.disputedDecisionId,
    involvedUserId: record.attesterUserId, disputed: hasEndorsementSanction(record.state) || hasGradeDispute(record),
    gradeDispute: hasGradeDispute(record) };
}

export async function openAppeal(actor: WorkflowActor, command: z.infer<typeof appealCommand>, requestId: string) {
  await consumeLimit(`appeal:${actor.userId}`, 10, 3_600_000);
  return getDb().transaction(async (tx) => {
    const { profile } = await scopedProfile(tx, actor, command.profileId);
    if (profile.guardianUserId !== actor.userId) throw new HttpError(404, "profile_unavailable");
    const target = await appealTarget(tx, profile.id, command.benchmarkId, command.endorsementId);
    if (!target.disputed) throw new HttpError(409, "appeal_target_not_disputed");
    const superseded = await tx.update(appeals).set({ status: "withdrawn", resolvedAt: Date.now(),
      resolutionCode: "superseded_decision" })
      .where(and(eq(targetColumn(target.kind), target.id), eq(appeals.profileId, profile.id), eq(appeals.openedBy, actor.userId),
        inArray(appeals.status, ["open", "in_review"]), sql`${appeals.disputedDecisionId} IS NOT ${target.decisionId}`))
      .returning({ id: appeals.id });
    for (const stale of superseded) await workflowAudit(tx, actor, requestId, "appeal.superseded", "appeal", stale.id, "withdrawn");
    const id = randomUUID();
    const [created] = await tx.insert(appeals).values({ id, profileId: profile.id, openedBy: actor.userId,
      benchmarkId: command.benchmarkId, endorsementId: command.endorsementId, reasonCode: command.reason,
      disputedDecisionId: target.decisionId, status: "open", createdAt: Date.now() }).onConflictDoNothing().returning({ id: appeals.id });
    if (!created) throw new HttpError(409, "active_appeal_exists");
    await workflowAudit(tx, actor, requestId, "appeal.opened", "appeal", id, "open");
    return { id, status: "open" as const };
  });
}

function independent(actor: WorkflowActor, ...interested: (string | null | undefined)[]) {
  if (actor.role !== "admin" || interested.includes(actor.userId)) throw new HttpError(403, "independent_reviewer_required");
}

export async function updateAppeal(actor: WorkflowActor, id: string, command: z.infer<typeof appealAction>, requestId: string) {
  await consumeLimit(`appeal:${actor.userId}`, 20, 3_600_000);
  return getDb().transaction(async (tx) => {
    const [appeal] = await tx.select().from(appeals).where(eq(appeals.id, id));
    if (!appeal) throw new HttpError(404, "appeal_unavailable");
    const { profile } = await scopedProfile(tx, actor, appeal.profileId);
    let resolutionCode: string | null = "resolution" in command ? command.resolution : null;
    if (command.action === "withdraw") {
      if (actor.userId !== appeal.openedBy || actor.userId !== profile.guardianUserId || actor.role !== "player_guardian") {
        throw new HttpError(404, "appeal_unavailable");
      }
    } else {
      const target = await appealTarget(tx, profile.id, appeal.benchmarkId, appeal.endorsementId);
      if (!target.disputed || target.decisionId !== appeal.disputedDecisionId) {
        throw new HttpError(409, "appeal_decision_changed");
      }
      const decision = await disputedDecision(tx, actor, target.kind, target.id, target.decisionId);
      independent(actor, appeal.openedBy, profile.guardianUserId, target.involvedUserId, decision?.actorUserId);
      if (target.gradeDispute && resolutionCode === "restore_verdict") resolutionCode = "clear_grade_mismatch";
    }
    const required = command.action === "uphold" || command.action === "deny" ? "in_review" : "open";
    if (appeal.status !== required || (required === "in_review" && appeal.reviewerUserId !== actor.userId)) {
      throw new HttpError(409, "invalid_appeal_transition");
    }
    const next = { begin: "in_review", uphold: "upheld", deny: "denied", withdraw: "withdrawn" } as const;
    const status = next[command.action];
    const [updated] = await tx.update(appeals).set({ status,
      reviewerUserId: command.action === "withdraw" ? null : actor.userId,
      resolutionCode,
      resolvedAt: status === "in_review" ? null : Date.now(),
    }).where(and(eq(appeals.id, id), eq(appeals.status, required))).returning({ id: appeals.id });
    if (!updated) throw new HttpError(409, "invalid_appeal_transition");
    await workflowAudit(tx, actor, requestId, "appeal.transition", "appeal", id, status);
    return { id, status };
  });
}

async function discrepancy(db: Reader, actor: WorkflowActor, profileId: string, inviteId: string) {
  const [evidence] = await db.select().from(trialInvites)
    .where(and(eq(trialInvites.id, inviteId), eq(trialInvites.profileId, profileId), eq(trialInvites.status, "completed")));
  if (!evidence?.discrepancyCode) throw new HttpError(404, "discrepancy_unavailable");
  independent(actor, evidence.scoutUserId);
}

async function consumeRestoration(db: Transaction, profileId: string, appealId: string, target: AppealTarget, targetId: string,
  decisionId: string | null, resolutionCode: "restore_verdict" | "clear_grade_mismatch" = "restore_verdict") {
  const [evidence] = await db.update(appeals).set({ restorationAppliedAt: Date.now() }).where(and(eq(appeals.id, appealId),
    eq(appeals.profileId, profileId), eq(appeals.status, "upheld"), eq(appeals.resolutionCode, resolutionCode),
    eq(targetColumn(target), targetId), isNull(appeals.restorationAppliedAt),
    sql`${appeals.disputedDecisionId} IS ${decisionId}`)).returning({ id: appeals.id });
  if (!evidence) throw new HttpError(404, "decision_unavailable");
}

export async function adjudicateBenchmark(actor: WorkflowActor, id: string, command: z.infer<typeof adminBenchmarkCommand>, requestId: string) {
  await consumeLimit(`adjudicate:${actor.userId}`, 20, 3_600_000);
  return getDb().transaction(async (tx) => {
    const [record] = await tx.select().from(drillBenchmarks).where(eq(drillBenchmarks.id, id));
    if (!record) throw new HttpError(404, "benchmark_unavailable");
    const { profile } = await scopedProfile(tx, actor, record.profileId);
    independent(actor, profile.guardianUserId, record.actorUserId);
    const flagging = command.action === "flag";
    if ((record.tier === "flagged_retest") === flagging) throw new HttpError(409, "invalid_benchmark_transition");
    if (flagging) await discrepancy(tx, actor, profile.id, command.inviteId);
    else await consumeRestoration(tx, profile.id, command.appealId, "benchmark", id, record.disputedDecisionId);
    const decision = flagging ? null : await disputedDecision(tx, actor, "benchmark", id, record.disputedDecisionId);
    const wasReviewReady = decision ? decision.outcomeCode === "review_ready" : Boolean(record.challengeId);
    const tier = flagging ? "flagged_retest" : wasReviewReady ? "review_ready" : "offline_queued";
    const auditId = await workflowAudit(tx, actor, requestId, flagging ? "benchmark.flagged" : "benchmark.restored",
      "benchmark", id, flagging ? record.tier : tier);
    const [updated] = await tx.update(drillBenchmarks).set({ tier, reviewedAt: Date.now(),
      disputedDecisionId: flagging ? auditId : null,
      qualityFlagsJson: tier === "flagged_retest" ? [...record.qualityFlagsJson, "trial_discrepancy"] : [],
    }).where(and(eq(drillBenchmarks.id, id), eq(drillBenchmarks.tier, record.tier))).returning({ id: drillBenchmarks.id });
    if (!updated) throw new HttpError(409, "invalid_benchmark_transition");
    return { id, tier };
  });
}

async function restoreEndorsement(db: Transaction, actor: WorkflowActor, record: typeof endorsements.$inferSelect, appealId: string) {
  const gradeDispute = hasGradeDispute(record);
  await consumeRestoration(db, record.profileId, appealId, "endorsement", record.id, record.disputedDecisionId,
    gradeDispute ? "clear_grade_mismatch" : "restore_verdict");
  const decision = await disputedDecision(db, actor, "endorsement", record.id, record.disputedDecisionId);
  const previousDecisionId = record.state === "revoked" ? decision?.previousDecisionId ?? null : null;
  // Historic squad revocations did not record whether the claim had reached quorum.
  const restorePending = decision?.outcomeCode === "pending_to_revoked"
    || (decision?.outcomeCode === "revoked" && record.pathway === "squad");
  if (previousDecisionId) return { state: "suspended" as const, disputedDecisionId: previousDecisionId, gradeConsistency: record.gradeConsistency };
  if (record.attesterUserId) {
    const [issuer] = await db.select({ id: users.id }).from(users).where(and(eq(users.id, record.attesterUserId),
      eq(users.workspaceId, actor.workspaceId), eq(users.role, "coach_teacher"), eq(users.verificationState, "verified")));
    if (!issuer) throw new HttpError(409, "attester_not_verified");
  }
  const [replacement] = await db.select({ id: endorsements.id }).from(endorsements)
    .where(and(eq(endorsements.profileId, record.profileId), eq(endorsements.pathway, record.pathway),
      ne(endorsements.id, record.id), ne(endorsements.state, "revoked"),
      sql`${endorsements.benchmarkId} IS ${record.benchmarkId}`, sql`${endorsements.attesterUserId} IS ${record.attesterUserId}`,
      sql`${endorsements.squadId} IS ${record.squadId}`)).limit(1);
  if (replacement) throw new HttpError(409, "endorsement_exists");
  return { state: restorePending ? "pending" as const : "active" as const, disputedDecisionId: null,
    gradeConsistency: gradeDispute ? "unavailable" as const : record.gradeConsistency };
}

export async function adjudicateEndorsement(actor: WorkflowActor, id: string, command: z.infer<typeof adminEndorsementCommand>, requestId: string) {
  await consumeLimit(`adjudicate:${actor.userId}`, 20, 3_600_000);
  return getDb().transaction(async (tx) => {
    const [record] = await tx.select().from(endorsements).where(eq(endorsements.id, id));
    if (!record) throw new HttpError(404, "endorsement_unavailable");
    const { profile } = await scopedProfile(tx, actor, record.profileId);
    independent(actor, record.attesterUserId, profile.guardianUserId);
    const valid = command.action === "suspend" ? record.state === "active"
      : command.action === "reinstate" ? hasEndorsementSanction(record.state) || hasGradeDispute(record) : record.state !== "revoked";
    if (!valid) throw new HttpError(409, "invalid_endorsement_transition");
    let restored: Awaited<ReturnType<typeof restoreEndorsement>> | undefined;
    if (command.reason === "corroborated_discrepancy" && command.inviteId && !command.appealId && command.action !== "reinstate") {
      await discrepancy(tx, actor, profile.id, command.inviteId);
    } else if (command.reason === "appeal_decision" && command.appealId && !command.inviteId && command.action === "reinstate") {
      restored = await restoreEndorsement(tx, actor, record, command.appealId);
    } else if (command.reason === "role_revoked" && record.attesterUserId && !command.inviteId && !command.appealId && command.action === "revoke") {
      const [issuer] = await tx.select({ id: users.id }).from(users).where(and(eq(users.id, record.attesterUserId),
        eq(users.workspaceId, actor.workspaceId), eq(users.verificationState, "revoked")));
      if (!issuer) throw new HttpError(409, "role_active");
    } else throw new HttpError(400, "invalid_authority");
    const state = restored?.state ?? (command.action === "suspend" ? "suspended" : "revoked");
    const outcome = restored && hasGradeDispute(record) ? "grade_unavailable"
      : !restored && state === "revoked" ? `${record.state}_to_revoked` : state;
    const auditId = await workflowAudit(tx, actor, requestId, restored ? "endorsement.restored" : "endorsement.adjudicated",
      "endorsement", id, outcome, !restored && state === "revoked" ? record.disputedDecisionId : null);
    const [updated] = await tx.update(endorsements).set({ state, decidedAt: state === "pending" ? null : Date.now(),
      disputedDecisionId: restored ? restored.disputedDecisionId : auditId, gradeConsistency: restored?.gradeConsistency })
      .where(and(eq(endorsements.id, id), eq(endorsements.state, record.state))).returning({ id: endorsements.id });
    if (!updated) throw new HttpError(409, "invalid_endorsement_transition");
    return { id, state };
  });
}

function hasEndorsementSanction(state: typeof endorsements.$inferSelect["state"]) {
  return state === "suspended" || state === "revoked";
}

function hasGradeDispute(record: typeof endorsements.$inferSelect) {
  return record.pathway === "school" && record.state === "active" && record.gradeConsistency === "mismatch";
}
