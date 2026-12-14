import "server-only";
import { randomUUID } from "node:crypto";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import type { ProspectCommand } from "@/contracts/prospect";
import { guardianConsents, playerProfiles, workspaces } from "@/db/schema";
import { hubs } from "@/domain/hubs";
import { requireCurrentActor } from "@/server/auth/demo-session";
import { getDb } from "./db";
import { HttpError } from "./http";
import { consumeLimit } from "./rate-limit";
import { workflowAudit, type WorkflowActor, type Reader } from "./workflow-access";

const customConsent = "synthetic_custom";
const ages = { "U-13": 12, "U-15": 14, "U-17": 16, "U-19": 17 } as const;

function ownedCustomProfiles(db: Reader, actor: WorkflowActor) {
  return db.select({ id: playerProfiles.id, initials: playerProfiles.initials, position: playerProfiles.position })
    .from(playerProfiles)
    .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id),
      eq(guardianConsents.guardianUserId, actor.userId), eq(guardianConsents.version, 1),
      eq(guardianConsents.methodCode, customConsent)))
    .where(and(eq(playerProfiles.workspaceId, actor.workspaceId), eq(playerProfiles.guardianUserId, actor.userId),
      isNull(playerProfiles.removedAt)));
}

export async function listCustomProspects(actor: WorkflowActor) {
  if (actor.role !== "player_guardian") return [];
  return ownedCustomProfiles(getDb(), actor).orderBy(desc(playerProfiles.createdAt), desc(playerProfiles.id)).limit(3);
}

export async function createProspect(actor: WorkflowActor, command: ProspectCommand, requestId: string) {
  if (actor.role !== "player_guardian") throw new HttpError(403, "role_forbidden");
  const hub = hubs.find((value) => value.code === command.hub);
  if (!hub) throw new HttpError(400, "invalid_request");
  await consumeLimit("demo:prospect:" + actor.workspaceId, 5, 3_600_000);
  return getDb().transaction(async (tx) => {
    await requireCurrentActor(tx, actor);
    const existing = ownedCustomProfiles(tx, actor).as("custom");
    const [{ total }] = await tx.select({ total: count() }).from(existing);
    if (total >= 3) throw new HttpError(409, "prospect_limit");
    const [workspace] = await tx.select({ createdAt: workspaces.createdAt }).from(workspaces).where(eq(workspaces.id, actor.workspaceId));
    const year = new Date(workspace.createdAt + 330 * 60_000).getUTCFullYear();
    const id = randomUUID();
    const now = Date.now();
    await tx.insert(playerProfiles).values({
      id, workspaceId: actor.workspaceId, guardianUserId: actor.userId, initials: command.initials,
      dob: (year - ages[command.bracket]) + "-01-01", stateCode: hub.state, districtCode: hub.district,
      position: command.position, visibility: "private", createdAt: now, updatedAt: now,
    });
    await tx.insert(guardianConsents).values({ id: randomUUID(), profileId: id, guardianUserId: actor.userId,
      version: 1, noticeVersion: "contest-v1", methodCode: customConsent, captureAllowed: true, scoutShareAllowed: false, grantedAt: now });
    await workflowAudit(tx, actor, requestId, "demo.prospect_created", "profile", id, "success");
    return { id, initials: command.initials, bracket: command.bracket, position: command.position, hub: command.hub };
  });
}
