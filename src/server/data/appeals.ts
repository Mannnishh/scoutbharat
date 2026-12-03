import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import type { z } from "zod";
import type { adminBenchmarkCommand, adminEndorsementCommand, appealAction, appealCommand } from "@/contracts/workflows";
import { appeals, auditLogs, drillBenchmarks, endorsements, playerProfiles, trialInvites, users } from "@/db/schema";
import { getDb } from "./db";
import { HttpError } from "./http";
import { consumeLimit } from "./rate-limit";
import { pageOf, scopedProfile, workflowAudit, type Reader, type WorkflowActor } from "./workflow-access";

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

async function targetRecords(db: Reader, profileId: string, benchmarkId?: string | null, endorsementId?: string | null) {
  const [benchmark] = benchmarkId ? await db.select().from(drillBenchmarks)
    .where(and(eq(drillBenchmarks.id, benchmarkId), eq(drillBenchmarks.profileId, profileId))) : [];
  const [endorsement] = endorsementId ? await db.select().from(endorsements)
    .where(and(eq(endorsements.id, endorsementId), eq(endorsements.profileId, profileId))) : [];
  if (benchmarkId ? !benchmark : !endorsement) throw new HttpError(404, "appeal_target_unavailable");
  return { benchmark, endorsement };
}

export async function openAppeal(actor: WorkflowActor, command: z.infer<typeof appealCommand>, requestId: string) {
  await consumeLimit(`appeal:${actor.userId}`, 10, 3_600_000);
  return getDb().transaction(async (tx) => {
    const { profile } = await scopedProfile(tx, actor, command.profileId);
    if (profile.guardianUserId !== actor.userId) throw new HttpError(404, "profile_unavailable");
    const { benchmark, endorsement } = await targetRecords(tx, profile.id, command.benchmarkId, command.endorsementId);
    if (benchmark ? benchmark.tier !== "flagged_retest"
      : (endorsement.state !== "suspended" && endorsement.state !== "revoked" && endorsement.gradeConsistency !== "mismatch")) {
      throw new HttpError(409, "appeal_target_not_disputed");
    }
    const id = randomUUID();
    const [created] = await tx.insert(appeals).values({ id, profileId: profile.id, openedBy: actor.userId,
      benchmarkId: command.benchmarkId, endorsementId: command.endorsementId, reasonCode: command.reason,
      status: "open", createdAt: Date.now() }).onConflictDoNothing().returning({ id: appeals.id });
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
    if (command.action === "withdraw") {
      if (actor.userId !== appeal.openedBy || actor.userId !== profile.guardianUserId || actor.role !== "player_guardian") {
        throw new HttpError(404, "appeal_unavailable");
      }
    } else {
      const { benchmark, endorsement } = await targetRecords(tx, profile.id, appeal.benchmarkId, appeal.endorsementId);
      independent(actor, appeal.openedBy, profile.guardianUserId, benchmark?.actorUserId, endorsement?.attesterUserId);
    }
    const required = command.action === "uphold" || command.action === "deny" ? "in_review" : "open";
    if (appeal.status !== required || (required === "in_review" && appeal.reviewerUserId !== actor.userId)) {
      throw new HttpError(409, "invalid_appeal_transition");
    }
    const next = { begin: "in_review", uphold: "upheld", deny: "denied", withdraw: "withdrawn" } as const;
    const status = next[command.action];
    const [updated] = await tx.update(appeals).set({ status,
      reviewerUserId: command.action === "withdraw" ? null : actor.userId,
      resolutionCode: "resolution" in command ? command.resolution : null,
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

async function upheld(db: Reader, profileId: string, appealId: string, target: "benchmark" | "endorsement", targetId: string) {
  const [evidence] = await db.select({ id: appeals.id }).from(appeals).where(and(eq(appeals.id, appealId),
    eq(appeals.profileId, profileId), eq(appeals.status, "upheld"), eq(appeals.resolutionCode, "restore_verdict"),
    eq(target === "benchmark" ? appeals.benchmarkId : appeals.endorsementId, targetId)));
  if (!evidence) throw new HttpError(404, "decision_unavailable");
}

export async function adjudicateBenchmark(actor: WorkflowActor, id: string, command: z.infer<typeof adminBenchmarkCommand>, requestId: string) {
  await consumeLimit(`adjudicate:${actor.userId}`, 20, 3_600_000);
  return getDb().transaction(async (tx) => {
    const [record] = await tx.select().from(drillBenchmarks).where(eq(drillBenchmarks.id, id));
    if (!record) throw new HttpError(404, "benchmark_unavailable");
    const { profile } = await scopedProfile(tx, actor, record.profileId);
    independent(actor, profile.guardianUserId, record.actorUserId);
    if (command.action === "flag") await discrepancy(tx, actor, profile.id, command.inviteId);
    else await upheld(tx, profile.id, command.appealId, "benchmark", id);
    if ((record.tier === "flagged_retest") === (command.action === "flag")) throw new HttpError(409, "invalid_benchmark_transition");
    const [flagEvidence] = command.action === "restore" ? await tx.select({ previous: auditLogs.outcomeCode }).from(auditLogs)
      .where(and(eq(auditLogs.workspaceId, actor.workspaceId), eq(auditLogs.targetKind, "benchmark"),
        eq(auditLogs.targetId, id), eq(auditLogs.eventCode, "benchmark.flagged")))
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id)).limit(1) : [];
    const tier = command.action === "flag" ? "flagged_retest"
      : (flagEvidence ? flagEvidence.previous === "review_ready" : Boolean(record.challengeId)) ? "review_ready" : "offline_queued";
    const [updated] = await tx.update(drillBenchmarks).set({ tier, reviewedAt: Date.now(),
      qualityFlagsJson: tier === "flagged_retest" ? [...record.qualityFlagsJson, "trial_discrepancy"] : [],
    }).where(and(eq(drillBenchmarks.id, id), eq(drillBenchmarks.tier, record.tier))).returning({ id: drillBenchmarks.id });
    if (!updated) throw new HttpError(409, "invalid_benchmark_transition");
    await workflowAudit(tx, actor, requestId, command.action === "flag" ? "benchmark.flagged" : "benchmark.restored",
      "benchmark", id, command.action === "flag" ? record.tier : tier);
    return { id, tier };
  });
}

export async function adjudicateEndorsement(actor: WorkflowActor, id: string, command: z.infer<typeof adminEndorsementCommand>, requestId: string) {
  await consumeLimit(`adjudicate:${actor.userId}`, 20, 3_600_000);
  return getDb().transaction(async (tx) => {
    const [record] = await tx.select().from(endorsements).where(eq(endorsements.id, id));
    if (!record) throw new HttpError(404, "endorsement_unavailable");
    const { profile } = await scopedProfile(tx, actor, record.profileId);
    independent(actor, record.attesterUserId, profile.guardianUserId);
    if (command.reason === "corroborated_discrepancy" && command.inviteId && !command.appealId && command.action !== "reinstate") {
      await discrepancy(tx, actor, profile.id, command.inviteId);
    } else if (command.reason === "appeal_decision" && command.appealId && !command.inviteId && command.action === "reinstate") {
      await upheld(tx, profile.id, command.appealId, "endorsement", id);
    } else if (command.reason === "role_revoked" && record.attesterUserId && !command.inviteId && !command.appealId && command.action === "revoke") {
      const [issuer] = await tx.select({ id: users.id }).from(users).where(and(eq(users.id, record.attesterUserId),
        eq(users.workspaceId, actor.workspaceId), eq(users.verificationState, "revoked")));
      if (!issuer) throw new HttpError(409, "role_active");
    } else throw new HttpError(400, "invalid_authority");
    const valid = command.action === "suspend" ? record.state === "active"
      : command.action === "reinstate" ? record.state === "suspended" : record.state !== "revoked";
    if (!valid) throw new HttpError(409, "invalid_endorsement_transition");
    const next = { suspend: "suspended", reinstate: "active", revoke: "revoked" } as const;
    const state = next[command.action];
    const [updated] = await tx.update(endorsements).set({ state, decidedAt: Date.now() })
      .where(and(eq(endorsements.id, id), eq(endorsements.state, record.state))).returning({ id: endorsements.id });
    if (!updated) throw new HttpError(409, "invalid_endorsement_transition");
    await workflowAudit(tx, actor, requestId, "endorsement.adjudicated", "endorsement", id, state);
    return { id, state };
  });
}
