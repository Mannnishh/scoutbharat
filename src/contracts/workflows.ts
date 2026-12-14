import { z } from "zod";
import { bands, drills, positions, tiers } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";
export { hubs };

export const venues = { district_ground: "District ground", school_pitch: "School pitch", training_turf: "Training turf" } as const;
export const endorsementCommand = z.discriminatedUnion("pathway", [
  z.strictObject({ pathway: z.literal("school"), benchmarkId: z.uuid(), gradeConsistency: z.enum(["match","mismatch","unavailable"]) }),
  z.strictObject({ pathway: z.literal("squad"), squadId: z.uuid(), benchmarkId: z.uuid().optional() }),
  z.strictObject({ pathway: z.literal("solo"), benchmarkId: z.uuid() }),
]);
export const confirmationCommand = z.strictObject({ voterProfileId: z.uuid(), decision: z.enum(["affirm","decline"]) });
export const inviteCommand = z.strictObject({ profileId: z.uuid(), venueCode: z.enum(["district_ground","school_pitch","training_turf"]),
  slotAt: z.iso.datetime({ offset: true }) });
export const inviteAction = z.union([
  z.strictObject({ action: z.enum(["accept","decline","withdraw"]) }),
  z.strictObject({ action: z.literal("complete"), outcome: z.enum(["attended","no_show","rescheduled"]),
    discrepancy: z.enum(["identity_mismatch","evidence_mismatch","eligibility_mismatch"]).optional() }),
]);
export const appealCommand = z.strictObject({
  profileId: z.uuid(), benchmarkId: z.uuid().optional(), endorsementId: z.uuid().optional(),
  reason: z.enum(["capture_quality","verification_error","endorsement_error"]),
}).refine(({ benchmarkId, endorsementId }) => Boolean(benchmarkId) !== Boolean(endorsementId));
export const appealAction = z.union([
  z.strictObject({ action: z.enum(["begin","withdraw"]) }),
  z.strictObject({ action: z.literal("uphold"), resolution: z.enum(["allow_retest","restore_verdict"]) }),
  z.strictObject({ action: z.literal("deny"), resolution: z.literal("evidence_insufficient") }),
]);
export const adminEndorsementCommand = z.strictObject({
  action: z.enum(["suspend","reinstate","revoke"]), reason: z.enum(["corroborated_discrepancy","appeal_decision","role_revoked"]),
  inviteId: z.uuid().optional(), appealId: z.uuid().optional(),
});
export const adminBenchmarkCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("flag"), reason: z.literal("corroborated_discrepancy"), inviteId: z.uuid() }),
  z.strictObject({ action: z.literal("restore"), reason: z.literal("appeal_decision"), appealId: z.uuid() }),
]);
export const pageQuery = z.strictObject({ cursor: z.string().min(1).max(256).optional(),
  limit: z.string().regex(/^(?:[1-9]|[1-4][0-9]|50)$/).transform(Number).optional() });
export const scoutQuery = pageQuery.extend({
  band: z.enum(bands).optional(), position: z.enum(positions).optional(),
  state: z.enum(["MN","KL","GA","WB","JH"]).optional(),
  district: z.enum(hubs.map((hub) => hub.district)).optional(),
  drill: z.enum(drills).optional(), tier: z.enum(tiers).optional(),
  percentile: z.string().regex(/^(?:0|[1-9][0-9]?|100)$/).transform(Number).optional(),
  lowerConfidence: z.enum(["yes","no"]).optional(),
});
