import "server-only";
import { randomUUID } from "node:crypto";
import { hubs } from "@/contracts/workflows";
import { drillBenchmarks, endorsements, guardianConsents, playerProfiles, squadConfirmations, squadMembers, squads, users } from "@/db/schema";
import { ageBand, percentile, protocolVersion, referenceVersion, type Drill } from "@/domain/benchmarks";
import type { Position } from "@/domain/dossier";
import type { TrustTier } from "@/domain/trust";
import type { getDb } from "./db";

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
export const demoSchool = "DEMO-SCHOOL";
const prospects: readonly [string, number, Position, TrustTier, number][] = [
  ["L.T.", 15, "FWD", "review_ready", 3180],
  ["M.P.", 14, "MID", "review_ready", 3490],
  ["R.N.", 17, "GK", "offline_queued", 3370],
  ["S.D.", 12, "DEF", "review_ready", 3950],
  ["J.B.", 16, "MID", "flagged_retest", 3400],
];

export async function seedProspects(tx: Transaction, seed: {
  workspaceId: string; guardianId: string; teacherId: string; primaryId: string; now: number; year: number;
}) {
  const { workspaceId, guardianId, teacherId, primaryId, now, year } = seed;
  const candidates = prospects.map(([initials, years, position, tier, sprint], index) => ({
    id: randomUUID(), workspaceId, guardianUserId: guardianId, initials, dob: `${year - years}-01-01`,
    stateCode: hubs[index].state, districtCode: hubs[index].district, schoolUdiseCode: index === 0 ? demoSchool : null,
    position, visibility: "scouts" as const, createdAt: now, updatedAt: now, tier, sprint,
  }));
  const voters = Array.from({ length: 12 }, (_, index) => ({
    id: randomUUID(), voterId: randomUUID(), initials: `V${index + 1}`,
  }));
  await tx.insert(users).values(voters.map(({ voterId }) => ({
    id: voterId, workspaceId, name: "Synthetic roster guardian", email: `${voterId}@scoutbharat.invalid`,
    role: "player_guardian" as const, emailVerified: true, verificationState: "verified" as const,
    createdAt: new Date(now), updatedAt: new Date(now), verifiedAt: new Date(now),
  })));
  await tx.insert(playerProfiles).values([...candidates, ...voters.map(({ id, voterId, initials }) => ({
    id, initials, workspaceId, guardianUserId: voterId, dob: `${year - 14}-01-01`,
    stateCode: "DEMO", position: "MID" as const, visibility: "private" as const, createdAt: now, updatedAt: now,
  }))]);
  await tx.insert(guardianConsents).values([...candidates, ...voters.map(({ id, voterId }) => ({ id, guardianUserId: voterId }))]
    .map((profile) => ({
      id: randomUUID(), profileId: profile.id, guardianUserId: profile.guardianUserId, version: 1,
      noticeVersion: "contest-v1", methodCode: "synthetic_seed", captureAllowed: true,
      scoutShareAllowed: "visibility" in profile, grantedAt: now,
    })));
  await tx.insert(drillBenchmarks).values(candidates.flatMap((profile, index) => {
    const band = ageBand(profile.dob, `${year}-01-01`)!;
    const measurements: [Drill, number][] = [["sprint20", profile.sprint], ["illinois", 15800 + index * 950], ["wall_pass", 12 + index]];
    return measurements.map(([drill, rawValue]) => ({
      id: randomUUID(), profileId: profile.id, actorUserId: guardianId, mutationId: randomUUID(), payloadDigest: "synthetic_fixture",
      drill, rawValue, ageBand: band, positionSnapshot: profile.position, protocolVersion, referenceVersion,
      consentVersion: 1, percentile: percentile(band, drill, rawValue), tier: profile.tier,
      qualityFlagsJson: profile.tier === "flagged_retest" ? ["ball_scale"] : [], summaryJson: {}, createdAt: now,
    }));
  }));
  const squadId = randomUUID();
  const endorsementId = randomUUID();
  await tx.insert(squads).values({ id: squadId, workspaceId, coachUserId: teacherId, createdAt: now });
  await tx.insert(squadMembers).values([primaryId, ...candidates.map(({ id }) => id), ...voters.map(({ id }) => id)]
    .map((profileId) => ({ squadId, profileId, joinedAt: now })));
  await tx.insert(endorsements).values({ id: endorsementId, profileId: candidates[1].id,
    attesterUserId: teacherId, squadId, pathway: "squad", state: "active", claimCode: "squad_participation", createdAt: now, decidedAt: now });
  await tx.insert(squadConfirmations).values(voters.map(({ id, voterId }, index) => ({
    id: randomUUID(), endorsementId, voterProfileId: id, guardianUserId: voterId,
    decision: index < 8 ? "affirm" as const : "decline" as const, createdAt: now,
  })));
}
