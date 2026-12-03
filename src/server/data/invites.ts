import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, lte } from "drizzle-orm";
import type { z } from "zod";
import type { inviteAction, inviteCommand } from "@/contracts/workflows";
import { guardianConsents, playerProfiles, trialInvites } from "@/db/schema";
import { getDb } from "./db";
import { HttpError } from "./http";
import { consumeLimit } from "./rate-limit";
import { dayMs, pageOf, scopedProfile, workflowAudit, type WorkflowActor } from "./workflow-access";

export async function listInvites(actor: WorkflowActor, query: { cursor?: string; limit?: number }, requestId: string) {
  const db = getDb();
  const scout = actor.role === "verified_scout" && !!actor.academyId;
  const now = Date.now();
  const rows = await db.select({ invite: trialInvites, initials: playerProfiles.initials, share: guardianConsents.scoutShareAllowed })
    .from(trialInvites).innerJoin(playerProfiles, eq(playerProfiles.id, trialInvites.profileId))
    .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id), isNull(guardianConsents.revokedAt),
      eq(guardianConsents.guardianUserId, playerProfiles.guardianUserId)))
    .where(and(eq(playerProfiles.workspaceId, actor.workspaceId), isNull(playerProfiles.removedAt),
      scout && actor.academyId ? and(eq(trialInvites.academyId, actor.academyId), eq(guardianConsents.scoutShareAllowed, true),
        eq(playerProfiles.visibility, "scouts")) : eq(playerProfiles.guardianUserId, actor.userId)));
  const page = pageOf(rows.map(({ invite, initials, share }) => ({
    id: invite.id, order: invite.createdAt, initials, venueCode: share ? invite.venueCode : null,
    slotAt: share ? invite.slotAt : null, status: invite.status === "sent" && invite.expiresAt <= now ? "expired" as const : invite.status,
    canAct: share, canComplete: scout && share && invite.status === "accepted" && invite.slotAt <= now,
    outcome: invite.outcomeCode, discrepancy: scout ? invite.discrepancyCode : undefined,
  })), query, `invites:${actor.workspaceId}:${actor.userId}`);
  await workflowAudit(db, actor, requestId, "trial.list", "workspace", actor.workspaceId, "success");
  return { ...page, data: page.data.map(({ order, ...row }) => { void order; return row; }) };
}

export async function createInvite(actor: WorkflowActor, command: z.infer<typeof inviteCommand>, requestId: string) {
  if (!actor.academyId) throw new HttpError(403, "academy_required");
  const academyId = actor.academyId;
  const slotAt = Date.parse(command.slotAt);
  const now = Date.now();
  if (slotAt <= now || slotAt > now + 30 * dayMs) throw new HttpError(422, "invalid_slot");
  const db = getDb();
  const { profile, consent } = await scopedProfile(db, actor, command.profileId);
  if (profile.visibility !== "scouts" || !consent.scoutShareAllowed) throw new HttpError(404, "profile_unavailable");
  try {
    await consumeLimit(`invites:${academyId}`, 10, dayMs);
  } catch (error) {
    if (error instanceof HttpError && error.status === 429) {
      await workflowAudit(db, actor, requestId, "trial.invite_limited", "academy", academyId, "denied");
    }
    throw error;
  }
  return db.transaction(async (tx) => {
    const { profile, consent } = await scopedProfile(tx, actor, command.profileId);
    if (profile.visibility !== "scouts" || !consent.scoutShareAllowed) throw new HttpError(404, "profile_unavailable");
    await tx.update(trialInvites).set({ status: "expired", updatedAt: now })
      .where(and(eq(trialInvites.academyId, academyId), eq(trialInvites.profileId, profile.id),
        eq(trialInvites.status, "sent"), lte(trialInvites.expiresAt, now)));
    const id = randomUUID();
    const [inserted] = await tx.insert(trialInvites).values({ id, profileId: profile.id, academyId, scoutUserId: actor.userId,
      status: "sent", venueCode: command.venueCode, slotAt, expiresAt: slotAt, createdAt: now, updatedAt: now })
      .onConflictDoNothing().returning({ id: trialInvites.id });
    if (!inserted) throw new HttpError(409, "active_invite_exists");
    await workflowAudit(tx, actor, requestId, "trial.invite_created", "invite", id, "sent");
    return { id, status: "sent" as const };
  });
}

export async function updateInvite(actor: WorkflowActor, id: string, command: z.infer<typeof inviteAction>, requestId: string) {
  await consumeLimit(`invite-action:${actor.userId}`, 30, 3_600_000);
  return getDb().transaction(async (tx) => {
    const [invite] = await tx.select().from(trialInvites).where(eq(trialInvites.id, id));
    if (!invite) throw new HttpError(404, "invite_unavailable");
    const { profile, consent } = await scopedProfile(tx, actor, invite.profileId);
    const guardianAction = command.action === "accept" || command.action === "decline";
    if (guardianAction ? actor.role !== "player_guardian" || profile.guardianUserId !== actor.userId
      : actor.role !== "verified_scout" || actor.academyId !== invite.academyId) throw new HttpError(404, "invite_unavailable");
    if (!consent.scoutShareAllowed || profile.visibility !== "scouts") throw new HttpError(404, "invite_unavailable");
    const now = Date.now();
    const completes = command.action === "complete";
    if (completes ? invite.status !== "accepted" || invite.slotAt > now : invite.status !== "sent" || invite.expiresAt <= now) {
      throw new HttpError(409, "invalid_invite_transition");
    }
    const next = { accept: "accepted", decline: "declined", withdraw: "withdrawn", complete: "completed" } as const;
    const status = next[command.action];
    const [updated] = await tx.update(trialInvites).set({ status, updatedAt: now,
      outcomeCode: completes ? command.outcome : null, discrepancyCode: completes ? command.discrepancy : null })
      .where(and(eq(trialInvites.id, id), eq(trialInvites.status, invite.status))).returning({ id: trialInvites.id });
    if (!updated) throw new HttpError(409, "invalid_invite_transition");
    await workflowAudit(tx, actor, requestId, completes && command.discrepancy ? "trial.discrepancy_reported" : "trial.invite_transition",
      "invite", id, status);
    return { id, status };
  });
}
