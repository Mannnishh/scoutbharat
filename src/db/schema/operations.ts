import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { users } from "./auth";
import { workspaces } from "./scope";

export const auditLogs = sqliteTable("audit_logs", {
  id: text().primaryKey(),
  workspaceId: text("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  actorUserId: text("actor_user_id").references(() => users.id, { onDelete: "set null" }),
  eventCode: text("event_code").notNull(),
  targetKind: text("target_kind").notNull(),
  targetId: text("target_id"),
  outcomeCode: text("outcome_code").notNull(),
  previousDecisionId: text("previous_decision_id"),
  requestId: text("request_id").notNull(),
  createdAt: integer("created_at").notNull(),
}, (t) => [
  index("audit_workspace_time").on(t.workspaceId, t.createdAt),
  index("audit_target_time").on(t.targetKind, t.targetId, t.createdAt),
]);

export const apiRateLimits = sqliteTable("api_rate_limits", {
  key: text().primaryKey(),
  windowStart: integer("window_start").notNull(),
  count: integer().notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (t) => [index("api_rate_expiry").on(t.expiresAt)]);

export const mutationReceipts = sqliteTable("mutation_receipts", {
  actorUserId: text("actor_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  operation: text().notNull(),
  mutationId: text("mutation_id").notNull(),
  payloadDigest: text("payload_digest").notNull(),
  resourceId: text("resource_id").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (t) => [primaryKey({ columns: [t.actorUserId, t.operation, t.mutationId] })]);
