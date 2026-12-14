import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, isNull, ne, or } from "drizzle-orm";
import type { z } from "zod";
import type { confirmationCommand, endorsementCommand } from "@/contracts/workflows";
import { drillBenchmarks, endorsements, guardianConsents, playerProfiles, squadConfirmations, squadMembers, squads, users } from "@/db/schema";
import { squadQuorum } from "@/domain/quorum";
import { getDb } from "./db";
import { HttpError } from "./http";
import { consumeLimit } from "./rate-limit";
import { scopedProfile, workflowAudit, type Reader, type WorkflowActor } from "./workflow-access";

export async function teacherEndorsementOptions(actor: WorkflowActor) {
  if (actor.role !== "coach_teacher") return [];
  const db = getDb();
  const rows = await db.select({ id: playerProfiles.id, initials: playerProfiles.initials,
    school: playerProfiles.schoolUdiseCode, squadId: squads.id }).from(playerProfiles)
    .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id),
      eq(guardianConsents.guardianUserId, playerProfiles.guardianUserId), isNull(guardianConsents.revokedAt),
      eq(guardianConsents.captureAllowed, true)))
    .leftJoin(squadMembers, and(eq(squadMembers.profileId, playerProfiles.id), isNull(squadMembers.leftAt)))
    .leftJoin(squads, and(eq(squads.id, squadMembers.squadId), eq(squads.workspaceId, actor.workspaceId), eq(squads.coachUserId, actor.userId)))
    .where(and(eq(playerProfiles.workspaceId, actor.workspaceId), isNull(playerProfiles.removedAt),
      ne(playerProfiles.guardianUserId, actor.userId),
      or(actor.schoolUdiseCode ? eq(playerProfiles.schoolUdiseCode, actor.schoolUdiseCode) : undefined, eq(squads.coachUserId, actor.userId))))
    .orderBy(playerProfiles.initials).limit(32);
  return Promise.all(rows.map(async (row) => {
    const school = !!actor.schoolUdiseCode && row.school === actor.schoolUdiseCode;
    const [benchmark] = school ? await db.select({ id: drillBenchmarks.id }).from(drillBenchmarks)
      .where(eq(drillBenchmarks.profileId, row.id)).orderBy(desc(drillBenchmarks.createdAt)).limit(1) : [];
    return { id: row.id, initials: row.initials, squadId: row.squadId, schoolBenchmarkId: benchmark?.id };
  }));
}

function eligibleSquadVoters(db: Reader, workspaceId: string, squadId: string, coachId: string, profileId: string, guardianId: string) {
  return db.select({ profileId: playerProfiles.id, guardianId: playerProfiles.guardianUserId })
    .from(squadMembers).innerJoin(playerProfiles, eq(squadMembers.profileId, playerProfiles.id))
    .innerJoin(users, and(eq(users.id, playerProfiles.guardianUserId), eq(users.workspaceId, workspaceId),
      eq(users.role, "player_guardian"), eq(users.verificationState, "verified")))
    .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id), isNull(guardianConsents.revokedAt),
      eq(guardianConsents.guardianUserId, users.id), eq(guardianConsents.captureAllowed, true)))
    .where(and(eq(squadMembers.squadId, squadId), eq(playerProfiles.workspaceId, workspaceId),
      isNull(squadMembers.leftAt), isNull(playerProfiles.removedAt), ne(playerProfiles.id, profileId),
      ne(playerProfiles.guardianUserId, guardianId), ne(playerProfiles.guardianUserId, coachId)));
}

export async function passportProvenance(actor: WorkflowActor, profileId: string) {
  const db = getDb();
  const { profile, consent } = await scopedProfile(db, actor, profileId);
  if (actor.role === "verified_scout") {
    if (!consent.scoutShareAllowed || profile.visibility !== "scouts") throw new HttpError(404, "profile_unavailable");
  } else if (actor.role !== "player_guardian" || profile.guardianUserId !== actor.userId) {
    throw new HttpError(404, "profile_unavailable");
  }
  const rows = await db.select({ pathway: endorsements.pathway, state: endorsements.state }).from(endorsements)
    .where(and(eq(endorsements.profileId, profile.id), actor.role === "verified_scout" ? eq(endorsements.state, "active") : undefined))
    .orderBy(desc(endorsements.createdAt));
  const votes = [];
  if (actor.role === "player_guardian" && consent.captureAllowed) {
    // An eligible roster guardian can vote from their own passport without access to the subject's private passport.
    const claims = await db.select({ id: endorsements.id, profileId: endorsements.profileId,
      guardian: playerProfiles.guardianUserId, squadId: squads.id, coachId: squads.coachUserId })
      .from(endorsements)
      .innerJoin(playerProfiles, and(eq(playerProfiles.id, endorsements.profileId), eq(playerProfiles.workspaceId, actor.workspaceId),
        isNull(playerProfiles.removedAt)))
      .innerJoin(squads, and(eq(squads.id, endorsements.squadId), eq(squads.workspaceId, actor.workspaceId),
        eq(squads.coachUserId, endorsements.attesterUserId)))
      .innerJoin(users, and(eq(users.id, squads.coachUserId), eq(users.workspaceId, actor.workspaceId),
        eq(users.role, "coach_teacher"), eq(users.verificationState, "verified")))
      .innerJoin(squadMembers, and(eq(squadMembers.squadId, squads.id), eq(squadMembers.profileId, playerProfiles.id),
        isNull(squadMembers.leftAt)))
      .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id),
        eq(guardianConsents.guardianUserId, playerProfiles.guardianUserId), isNull(guardianConsents.revokedAt),
        eq(guardianConsents.captureAllowed, true)))
      .where(and(eq(endorsements.pathway, "squad"), eq(endorsements.state, "pending"),
        ne(playerProfiles.guardianUserId, actor.userId))).limit(12);
    for (const claim of claims) {
      const eligible = await eligibleSquadVoters(db, actor.workspaceId, claim.squadId, claim.coachId, claim.profileId, claim.guardian);
      if (!eligible.some((entry) => entry.profileId === profileId && entry.guardianId === actor.userId)) continue;
      const [vote] = await db.select({ id: squadConfirmations.id }).from(squadConfirmations)
        .where(and(eq(squadConfirmations.endorsementId, claim.id), eq(squadConfirmations.voterProfileId, profileId)));
      if (!vote) votes.push(claim.id);
    }
  }
  return { rows, votes };
}

export async function createEndorsement(actor: WorkflowActor, profileId: string,
  command: z.infer<typeof endorsementCommand>, requestId: string) {
  await consumeLimit(`endorse:${actor.userId}`, 20, 3_600_000);
  return getDb().transaction(async (tx) => {
    const { profile, consent } = await scopedProfile(tx, actor, profileId);
    if (!consent.captureAllowed) throw new HttpError(403, "consent_revoked");
    if (command.pathway === "solo") {
      if (actor.role !== "player_guardian" || profile.guardianUserId !== actor.userId) throw new HttpError(404, "profile_unavailable");
    } else {
      if (actor.role !== "coach_teacher" || profile.guardianUserId === actor.userId) throw new HttpError(403, "role_forbidden");
      if (command.pathway === "school" && (!actor.schoolUdiseCode || actor.schoolUdiseCode !== profile.schoolUdiseCode)) {
        throw new HttpError(404, "school_assignment_unavailable");
      }
      if (command.pathway === "squad") {
        const [member] = await tx.select({ id: squads.id }).from(squads).innerJoin(squadMembers,
          and(eq(squadMembers.squadId, squads.id), eq(squadMembers.profileId, profileId), isNull(squadMembers.leftAt)))
          .where(and(eq(squads.id, command.squadId), eq(squads.workspaceId, actor.workspaceId), eq(squads.coachUserId, actor.userId)));
        if (!member) throw new HttpError(404, "squad_assignment_unavailable");
      }
    }
    if (command.benchmarkId) {
      const [benchmark] = await tx.select({ id: drillBenchmarks.id }).from(drillBenchmarks)
        .where(and(eq(drillBenchmarks.id, command.benchmarkId), eq(drillBenchmarks.profileId, profileId)));
      if (!benchmark) throw new HttpError(404, "benchmark_unavailable");
    }
    const issuer = command.pathway === "solo" ? null : actor.userId;
    const squad = command.pathway === "squad" ? command.squadId : null;
    const [existing] = await tx.select({ id: endorsements.id }).from(endorsements)
      .where(and(eq(endorsements.profileId, profileId), eq(endorsements.pathway, command.pathway),
        issuer ? eq(endorsements.attesterUserId, issuer) : isNull(endorsements.attesterUserId),
        squad ? eq(endorsements.squadId, squad) : isNull(endorsements.squadId),
        command.benchmarkId ? eq(endorsements.benchmarkId, command.benchmarkId) : isNull(endorsements.benchmarkId),
        ne(endorsements.state, "revoked")));
    if (existing) throw new HttpError(409, "endorsement_exists");
    const now = Date.now();
    const id = randomUUID();
    const state = command.pathway === "squad" ? "pending" : "active";
    const claims = { school: "school_attestation", squad: "squad_participation", solo: "solo_provenance" } as const;
    await tx.insert(endorsements).values({ id, profileId, pathway: command.pathway, state,
      benchmarkId: command.benchmarkId, attesterUserId: issuer, squadId: squad, claimCode: claims[command.pathway],
      gradeConsistency: command.pathway === "school" ? command.gradeConsistency : null,
      createdAt: now, decidedAt: state === "active" ? now : null });
    await workflowAudit(tx, actor, requestId, "endorsement.opened", "endorsement", id, state);
    return { id, state };
  });
}

export async function confirmEndorsement(actor: WorkflowActor, id: string,
  command: z.infer<typeof confirmationCommand>, requestId: string) {
  await consumeLimit(`endorse:${actor.userId}`, 20, 3_600_000);
  return getDb().transaction(async (tx) => {
    const [claim] = await tx.select({ endorsement: endorsements, squad: squads }).from(endorsements)
      .innerJoin(squads, eq(endorsements.squadId, squads.id))
      .innerJoin(users, and(eq(users.id, endorsements.attesterUserId), eq(users.id, squads.coachUserId),
        eq(users.workspaceId, actor.workspaceId), eq(users.role, "coach_teacher"), eq(users.verificationState, "verified")))
      .innerJoin(squadMembers, and(eq(squadMembers.squadId, squads.id), eq(squadMembers.profileId, endorsements.profileId),
        isNull(squadMembers.leftAt)))
      .where(and(eq(endorsements.id, id), eq(endorsements.pathway, "squad"), eq(squads.workspaceId, actor.workspaceId)));
    if (!claim) throw new HttpError(404, "endorsement_unavailable");
    const { endorsement, squad } = claim;
    const { profile, consent } = await scopedProfile(tx, actor, endorsement.profileId);
    if (!consent.captureAllowed) throw new HttpError(404, "endorsement_unavailable");
    const eligible = await eligibleSquadVoters(tx, actor.workspaceId, squad.id, squad.coachUserId, profile.id, profile.guardianUserId);
    if (!eligible.some((member) => member.profileId === command.voterProfileId && member.guardianId === actor.userId)) {
      throw new HttpError(404, "vote_unavailable");
    }
    if (endorsement.state !== "pending") throw new HttpError(409, "voting_closed");
    const [vote] = await tx.insert(squadConfirmations).values({ id: randomUUID(), endorsementId: id,
      voterProfileId: command.voterProfileId, guardianUserId: actor.userId, decision: command.decision, createdAt: Date.now() })
      .onConflictDoNothing().returning({ id: squadConfirmations.id });
    if (!vote) throw new HttpError(409, "vote_exists");
    const members = new Map(eligible.map(({ profileId, guardianId }) => [profileId, guardianId]));
    const votes = (await tx.select().from(squadConfirmations).where(eq(squadConfirmations.endorsementId, id)))
      .filter((entry) => members.get(entry.voterProfileId) === entry.guardianUserId);
    if (squadQuorum(eligible.length, votes.filter(({ decision }) => decision === "affirm").length, votes.length)) {
      await tx.update(endorsements).set({ state: "active", decidedAt: Date.now() })
        .where(and(eq(endorsements.id, id), eq(endorsements.state, "pending")));
    }
    await workflowAudit(tx, actor, requestId, "endorsement.vote_recorded", "endorsement", id, "acknowledged");
    return { acknowledged: true };
  });
}
