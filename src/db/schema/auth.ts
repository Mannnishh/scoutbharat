import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { roles, verificationStates } from "./constants";
import { academies, workspaces } from "./scope";

const date = (name: string) => integer(name, { mode: "timestamp_ms" });

export const users = sqliteTable("users", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text(),
  createdAt: date("created_at").notNull(),
  updatedAt: date("updated_at").notNull(),
  role: text({ enum: roles }).notNull(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  academyId: text("academy_id").references(() => academies.id, { onDelete: "cascade" }),
  schoolUdiseCode: text("school_udise_code"),
  verificationState: text("verification_state", { enum: verificationStates }).notNull(),
  verifiedAt: date("verified_at"),
}, (t) => [
  index("user_workspace").on(t.workspaceId),
  check("user_role", sql`${t.role} IN ('player_guardian', 'coach_teacher', 'verified_scout', 'admin')`),
  check("user_verification", sql`${t.verificationState} IN ('pending', 'verified', 'revoked')`),
  check("verified_scout_academy", sql`${t.role} <> 'verified_scout' OR ${t.verificationState} <> 'verified' OR ${t.academyId} IS NOT NULL`),
]);

export const sessions = sqliteTable("sessions", {
  id: text().primaryKey(),
  expiresAt: date("expires_at").notNull(),
  token: text().notNull().unique(),
  createdAt: date("created_at").notNull(),
  updatedAt: date("updated_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
}, (t) => [index("session_user").on(t.userId)]);

export const accounts = sqliteTable("accounts", {
  id: text().primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: date("access_token_expires_at"),
  refreshTokenExpiresAt: date("refresh_token_expires_at"),
  scope: text(),
  password: text(),
  createdAt: date("created_at").notNull(),
  updatedAt: date("updated_at").notNull(),
}, (t) => [index("account_user").on(t.userId), uniqueIndex("account_provider_id").on(t.providerId, t.accountId)]);

export const verifications = sqliteTable("verifications", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: date("expires_at").notNull(),
  createdAt: date("created_at").notNull(),
  updatedAt: date("updated_at").notNull(),
}, (t) => [index("verification_identifier").on(t.identifier)]);

export const authRateLimits = sqliteTable("auth_rate_limits", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: integer("last_request").notNull(),
});
