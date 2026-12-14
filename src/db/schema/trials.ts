import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { users } from "./auth";
import { bands, positions } from "./constants";
import { guardianConsents, playerProfiles } from "./football";
import { workspaces } from "./scope";

export const memberships = sqliteTable("memberships", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  hub: text().notNull(),
  organization: text(),
  bracket: text({ enum: bands }),
}, (t) => [
  check("membership_bracket", sql`${t.bracket} IN ('U-13','U-15','U-17','U-19')`),
  check("membership_details", sql`(${t.bracket} IS NULL) <> (${t.organization} IS NULL)`),
]);

export const openTrials = sqliteTable("open_trials", {
  id: text().primaryKey(),
  workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
  createdBy: text("created_by").references(() => users.id, { onDelete: "cascade" }),
  audience: text({ enum: ["sample", "open", "guest"] }).notNull(),
  hub: text().notNull(),
  stateCode: text("state_code").notNull(),
  bracket: text({ enum: bands }).notNull(),
  position: text({ enum: positions }).notNull(),
  format: text({ enum: ["district_selection", "academy_assessment", "position_clinic"] }).notNull(),
  startsAt: integer("starts_at").notNull(),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  index("open_trial_date").on(t.audience, t.startsAt, t.id),
  index("open_trial_workspace").on(t.workspaceId),
  check("open_trial_audience", sql`(${t.audience} = 'sample' AND ${t.workspaceId} IS NULL AND ${t.createdBy} IS NULL)
    OR (${t.audience} IN ('open','guest') AND ${t.workspaceId} IS NOT NULL AND ${t.createdBy} IS NOT NULL)`),
  check("open_trial_bracket", sql`${t.bracket} IN ('U-13','U-15','U-17','U-19')`),
  check("open_trial_position", sql`${t.position} IN ('GK','DEF','MID','FWD')`),
  check("open_trial_format", sql`${t.format} IN ('district_selection','academy_assessment','position_clinic')`),
]);

export const trialApplications = sqliteTable("trial_applications", {
  id: text().primaryKey(),
  trialId: text("trial_id").notNull().references(() => openTrials.id, { onDelete: "cascade" }),
  profileId: text("profile_id").notNull().references(() => playerProfiles.id, { onDelete: "cascade" }),
  consentId: text("consent_id").notNull().references(() => guardianConsents.id, { onDelete: "cascade" }),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  uniqueIndex("trial_application_profile").on(t.profileId, t.trialId),
  index("trial_application_consent").on(t.consentId),
]);
