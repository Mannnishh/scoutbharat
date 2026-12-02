import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { verificationStates } from "./constants";

export const workspaces = sqliteTable("workspaces", {
  id: text().primaryKey(),
  mode: text({ enum: ["synthetic", "restricted"] }).notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at"),
}, (t) => [
  index("workspace_expiry").on(t.mode, t.expiresAt),
  check("workspace_mode", sql`${t.mode} IN ('synthetic', 'restricted')`),
]);

export const academies = sqliteTable("academies", {
  id: text().primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  verificationState: text("verification_state", { enum: verificationStates }).notNull(),
  verifiedAt: integer("verified_at"),
}, (t) => [
  index("academy_workspace").on(t.workspaceId),
  check("academy_verification", sql`${t.verificationState} IN ('pending', 'verified', 'revoked')`),
]);
