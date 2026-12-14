import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { z } from "zod";
import type { scoutQuery } from "@/contracts/workflows";
import { drillBenchmarks, guardianConsents, playerProfiles, workspaces } from "@/db/schema";
import { ageBand } from "@/domain/benchmarks";
import { getDb } from "./db";
import { pageOf, workflowAudit, type WorkflowActor } from "./workflow-access";

export type ScoutFilters = z.infer<typeof scoutQuery>;

export async function findProspects(actor: WorkflowActor, filters: ScoutFilters, requestId: string) {
  const db = getDb();
  const rows = await db.select({
    id: playerProfiles.id, initials: playerProfiles.initials, position: playerProfiles.position, state: playerProfiles.stateCode,
    district: playerProfiles.districtCode, dob: playerProfiles.dob, createdAt: workspaces.createdAt,
    drill: drillBenchmarks.drill, tier: drillBenchmarks.tier, percentile: drillBenchmarks.percentile,
  }).from(playerProfiles).innerJoin(workspaces, eq(workspaces.id, playerProfiles.workspaceId))
    .innerJoin(guardianConsents, and(eq(guardianConsents.profileId, playerProfiles.id), isNull(guardianConsents.revokedAt),
      eq(guardianConsents.guardianUserId, playerProfiles.guardianUserId), eq(guardianConsents.scoutShareAllowed, true)))
    .innerJoin(drillBenchmarks, eq(drillBenchmarks.profileId, playerProfiles.id))
    .where(and(eq(playerProfiles.workspaceId, actor.workspaceId), eq(playerProfiles.visibility, "scouts"), isNull(playerProfiles.removedAt),
      filters.state ? eq(playerProfiles.stateCode, filters.state) : undefined,
      filters.district ? eq(playerProfiles.districtCode, filters.district) : undefined,
      filters.position ? eq(playerProfiles.position, filters.position) : undefined))
    .orderBy(desc(drillBenchmarks.createdAt), desc(drillBenchmarks.id));
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = `${row.id}:${row.drill}`;
    if (!latest.has(key)) latest.set(key, row);
  }
  const results = new Map<string, { id: string; initials: string; position: string; state: string; district: string | null;
    band: string; order: number; scores: { drill: (typeof rows)[number]["drill"]; tier: (typeof rows)[number]["tier"]; percentile: number }[] }>();
  for (const row of latest.values()) {
    const year = new Date(row.createdAt + 330 * 60_000).getUTCFullYear();
    const band = ageBand(row.dob, `${year}-01-01`);
    if (!band || row.tier === "flagged_retest" || (filters.band && band !== filters.band) || (filters.drill && row.drill !== filters.drill)
      || (filters.tier && row.tier !== filters.tier) || (filters.lowerConfidence !== "yes" && filters.tier !== "offline_queued" && row.tier === "offline_queued")
      || row.percentile === null || row.percentile < (filters.percentile ?? 0)) continue;
    const item = results.get(row.id) ?? { id: row.id, initials: row.initials, position: row.position,
      state: row.state, district: row.district, band, order: row.percentile, scores: [] };
    item.order = Math.max(item.order, row.percentile);
    item.scores.push({ drill: row.drill, tier: row.tier, percentile: row.percentile });
    results.set(row.id, item);
  }
  const { cursor, limit, ...scope } = filters;
  const page = pageOf([...results.values()], { cursor, limit }, JSON.stringify(["scout", actor.userId, actor.workspaceId, scope]));
  await workflowAudit(db, actor, requestId, "scout.search", "workspace", actor.workspaceId, "success");
  return { ...page, data: page.data.map(({ id, initials, position, state, district, band, scores }) =>
    ({ id, initials, position, state, district, band, scores })) };
}
