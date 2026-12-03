import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, ne } from "drizzle-orm";
import type { z } from "zod";
import type { confirmationCommand, endorsementCommand } from "@/contracts/workflows";
import { drillBenchmarks, endorsements, guardianConsents, playerProfiles, squadConfirmations, squadMembers, squads, users } from "@/db/schema";
import { squadQuorum } from "@/domain/quorum";
import { getDb } from "./db";
import { HttpError } from "./http";
import { consumeLimit } from "./rate-limit";
import { scopedProfile, workflowAudit, type WorkflowActor } from "./workflow-access";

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
    const eligible = await tx.select({ profileId: playerProfiles.id, guardianId: playerProfiles.guardianUserId })
      .from(squadMembers).innerJoin(playerProfiles, eq(squadMembers.profileId, playerProfiles.id))
      .innerJoin(users, and(eq(users.id, playerProfiles.guardianUserId), eq(users.workspaceId, actor.workspaceId),
        eq(users.role, "player_guardian"), eq(users.verificationState, "verified")))
      .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id), isNull(guardianConsents.revokedAt),
        eq(guardianConsents.guardianUserId, users.id), eq(guardianConsents.captureAllowed, true)))
      .where(and(eq(squadMembers.squadId, squad.id), eq(playerProfiles.workspaceId, actor.workspaceId),
        isNull(squadMembers.leftAt), isNull(playerProfiles.removedAt), ne(playerProfiles.id, profile.id),
        ne(playerProfiles.guardianUserId, profile.guardianUserId), ne(playerProfiles.guardianUserId, squad.coachUserId)));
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
