import { sql } from "drizzle-orm";
import { type AnySQLiteColumn, check, index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth";
import { bands, drills, positions, tiers } from "./constants";
import { academies, workspaces } from "./scope";

export const playerProfiles = sqliteTable("player_profiles", {
  id: text().primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  guardianUserId: text("guardian_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  initials: text().notNull(),
  dob: text().notNull(),
  stateCode: text("state_code").notNull(),
  districtCode: text("district_code"),
  schoolUdiseCode: text("school_udise_code"),
  position: text({ enum: positions }).notNull(),
  visibility: text({ enum: ["private", "scouts"] }).notNull(),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
  removedAt: integer("removed_at"),
}, (t) => [
  index("profile_discovery").on(t.workspaceId, t.visibility, t.stateCode, t.districtCode),
  check("profile_position", sql`${t.position} IN ('GK', 'DEF', 'MID', 'FWD')`),
  check("profile_visibility", sql`${t.visibility} IN ('private', 'scouts')`),
]);

export const guardianConsents = sqliteTable("guardian_consents", {
  id: text().primaryKey(),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  guardianUserId: text("guardian_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  noticeVersion: text("notice_version").notNull(),
  methodCode: text("method_code").notNull(),
  captureAllowed: integer("capture_allowed", { mode: "boolean" }).notNull(),
  scoutShareAllowed: integer("scout_share_allowed", { mode: "boolean" }).notNull(),
  grantedAt: integer("granted_at").notNull(),
  revokedAt: integer("revoked_at"),
}, (t) => [
  uniqueIndex("consent_version").on(t.profileId, t.version),
  uniqueIndex("consent_current").on(t.profileId).where(sql`${t.revokedAt} IS NULL`),
  check("consent_version_positive", sql`${t.version} > 0`),
]);

export const squads = sqliteTable("squads", {
  id: text().primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  coachUserId: text("coach_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: integer("created_at").notNull(),
}, (t) => [index("squad_workspace").on(t.workspaceId)]);

export const squadMembers = sqliteTable("squad_members", {
  squadId: text("squad_id").notNull().references(() => squads.id, { onDelete: "cascade" }),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  joinedAt: integer("joined_at").notNull(),
  leftAt: integer("left_at"),
}, (t) => [primaryKey({ columns: [t.squadId, t.profileId] })]);

export const captureChallenges = sqliteTable("capture_challenges", {
  id: text().primaryKey(),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  issuedTo: text("issued_to").notNull().references(() => users.id, { onDelete: "cascade" }),
  drill: text({ enum: drills }).notNull(),
  protocolVersion: text("protocol_version").notNull(),
  gestureCodesJson: text("gesture_codes_json", { mode: "json" }).$type<string[]>().notNull(),
  nonceDigest: text("nonce_digest").notNull().unique(),
  expiresAt: integer("expires_at").notNull(),
  consumedAt: integer("consumed_at"),
}, (t) => [check("challenge_drill", sql`${t.drill} IN ('sprint20', 'illinois', 'wall_pass')`)]);

export const drillBenchmarks = sqliteTable("drill_benchmarks", {
  id: text().primaryKey(),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  actorUserId: text("actor_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  mutationId: text("mutation_id").notNull(),
  payloadDigest: text("payload_digest").notNull(),
  drill: text({ enum: drills }).notNull(),
  rawValue: integer("raw_value").notNull(),
  ageBand: text("age_band", { enum: bands }).notNull(),
  positionSnapshot: text("position_snapshot", { enum: positions }).notNull(),
  protocolVersion: text("protocol_version").notNull(),
  referenceVersion: text("reference_version").notNull(),
  consentVersion: integer("consent_version").notNull(),
  percentile: real(),
  tier: text({ enum: tiers }).notNull(),
  challengeId: text("challenge_id").unique().references(() => captureChallenges.id, { onDelete: "set null" }),
  supersedesId: text("supersedes_id").unique().references((): AnySQLiteColumn => drillBenchmarks.id, { onDelete: "set null" }),
  qualityFlagsJson: text("quality_flags_json", { mode: "json" }).$type<string[]>().notNull(),
  summaryJson: text("summary_json", { mode: "json" }).$type<Record<string, number | string | null>>().notNull(),
  createdAt: integer("created_at").notNull(),
  reviewedAt: integer("reviewed_at"),
  disputedDecisionId: text("disputed_decision_id"),
}, (t) => [
  uniqueIndex("benchmark_mutation").on(t.actorUserId, t.mutationId),
  index("benchmark_profile_drill_created").on(t.profileId, t.drill, t.createdAt),
  check("benchmark_position", sql`${t.positionSnapshot} IN ('GK', 'DEF', 'MID', 'FWD')`),
  check("benchmark_band", sql`${t.ageBand} IN ('U-13', 'U-15', 'U-17', 'U-19')`),
  check("benchmark_tier", sql`${t.tier} IN ('offline_queued', 'review_ready', 'flagged_retest')`),
  check("benchmark_percentile", sql`${t.percentile} BETWEEN 0 AND 100`),
  check("benchmark_measurement", sql`(${t.drill} = 'sprint20' AND ${t.rawValue} BETWEEN 1000 AND 30000)
    OR (${t.drill} = 'illinois' AND ${t.rawValue} BETWEEN 5000 AND 120000)
    OR (${t.drill} = 'wall_pass' AND ${t.rawValue} BETWEEN 0 AND 20)`),
]);

export const endorsements = sqliteTable("endorsements", {
  id: text().primaryKey(),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  benchmarkId: text("benchmark_id").references(() => drillBenchmarks.id, { onDelete: "cascade" }),
  attesterUserId: text("attester_user_id").references(() => users.id, { onDelete: "cascade" }),
  squadId: text("squad_id").references(() => squads.id, { onDelete: "cascade" }),
  pathway: text({ enum: ["school", "squad", "solo"] }).notNull(),
  state: text({ enum: ["pending", "active", "suspended", "revoked"] }).notNull(),
  claimCode: text("claim_code").notNull(),
  gradeConsistency: text("grade_consistency", { enum: ["match", "mismatch", "unavailable"] }),
  createdAt: integer("created_at").notNull(),
  decidedAt: integer("decided_at"),
  disputedDecisionId: text("disputed_decision_id"),
}, (t) => [
  index("endorsement_profile").on(t.profileId),
  uniqueIndex("endorsement_active_school").on(t.profileId, t.claimCode, t.benchmarkId, t.attesterUserId)
    .where(sql`${t.state} = 'active' AND ${t.pathway} = 'school'`),
  uniqueIndex("endorsement_active_solo").on(t.profileId, t.claimCode, t.benchmarkId)
    .where(sql`${t.state} = 'active' AND ${t.pathway} = 'solo'`),
  uniqueIndex("endorsement_active_squad_benchmark").on(t.profileId, t.claimCode, t.benchmarkId, t.attesterUserId, t.squadId)
    .where(sql`${t.state} = 'active' AND ${t.pathway} = 'squad' AND ${t.benchmarkId} IS NOT NULL`),
  uniqueIndex("endorsement_active_squad").on(t.profileId, t.claimCode, t.attesterUserId, t.squadId)
    .where(sql`${t.state} = 'active' AND ${t.pathway} = 'squad' AND ${t.benchmarkId} IS NULL`),
  check("endorsement_state", sql`${t.state} IN ('pending', 'active', 'suspended', 'revoked')`),
  check("endorsement_grade", sql`${t.gradeConsistency} IN ('match', 'mismatch', 'unavailable')`),
  check("endorsement_pathway", sql`(${t.pathway} = 'school' AND ${t.attesterUserId} IS NOT NULL
    AND ${t.benchmarkId} IS NOT NULL AND ${t.squadId} IS NULL)
    OR (${t.pathway} = 'squad' AND ${t.attesterUserId} IS NOT NULL
    AND ${t.squadId} IS NOT NULL AND ${t.gradeConsistency} IS NULL)
    OR (${t.pathway} = 'solo' AND ${t.benchmarkId} IS NOT NULL
    AND ${t.attesterUserId} IS NULL AND ${t.squadId} IS NULL AND ${t.gradeConsistency} IS NULL)`),
]);

export const squadConfirmations = sqliteTable("squad_confirmations", {
  id: text().primaryKey(),
  endorsementId: text("endorsement_id").notNull().references(() => endorsements.id, { onDelete: "cascade" }),
  voterProfileId: text("voter_profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  guardianUserId: text("guardian_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  decision: text({ enum: ["affirm", "decline"] }).notNull(),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  uniqueIndex("squad_confirmation_vote").on(t.endorsementId, t.voterProfileId),
  check("squad_confirmation_decision", sql`${t.decision} IN ('affirm', 'decline')`),
]);

export const trialInvites = sqliteTable("trial_invites", {
  id: text().primaryKey(),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  academyId: text("academy_id").notNull().references(() => academies.id, { onDelete: "cascade" }),
  scoutUserId: text("scout_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: text({ enum: ["sent", "accepted", "declined", "withdrawn", "expired", "completed"] }).notNull(),
  venueCode: text("venue_code").notNull(),
  slotAt: integer("slot_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  outcomeCode: text("outcome_code"),
  discrepancyCode: text("discrepancy_code"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
}, (t) => [
  index("invite_academy_status").on(t.academyId, t.status),
  index("invite_profile_status").on(t.profileId, t.status),
  uniqueIndex("invite_active").on(t.academyId, t.profileId).where(sql`${t.status} IN ('sent', 'accepted')`),
  check("invite_status", sql`${t.status} IN ('sent', 'accepted', 'declined', 'withdrawn', 'expired', 'completed')`),
]);

export const appeals = sqliteTable("appeals", {
  id: text().primaryKey(),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  openedBy: text("opened_by").notNull().references(() => users.id, { onDelete: "cascade" }),
  benchmarkId: text("benchmark_id").references(() => drillBenchmarks.id, { onDelete: "cascade" }),
  endorsementId: text("endorsement_id").references(() => endorsements.id, { onDelete: "cascade" }),
  reasonCode: text("reason_code").notNull(),
  status: text({ enum: ["open", "in_review", "upheld", "denied", "withdrawn"] }).notNull(),
  reviewerUserId: text("reviewer_user_id").references(() => users.id, { onDelete: "set null" }),
  resolutionCode: text("resolution_code"),
  createdAt: integer("created_at").notNull(),
  resolvedAt: integer("resolved_at"),
  disputedDecisionId: text("disputed_decision_id"),
  restorationAppliedAt: integer("restoration_applied_at"),
}, (t) => [
  uniqueIndex("appeal_active_benchmark").on(t.benchmarkId).where(sql`${t.status} IN ('open','in_review')`),
  uniqueIndex("appeal_active_endorsement").on(t.endorsementId).where(sql`${t.status} IN ('open','in_review')`),
  check("appeal_target", sql`(${t.benchmarkId} IS NULL) <> (${t.endorsementId} IS NULL)`),
  check("appeal_status", sql`${t.status} IN ('open', 'in_review', 'upheld', 'denied', 'withdrawn')`),
  check("appeal_independent_reviewer", sql`${t.reviewerUserId} <> ${t.openedBy}`),
]);
