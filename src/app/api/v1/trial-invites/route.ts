import { inviteCommand, pageQuery } from "@/contracts/workflows";
import { handleRequest, json, readJson } from "@/server/data/http";
import { createInvite, listInvites } from "@/server/data/invites";
import { consumeLimit } from "@/server/data/rate-limit";
import { listJson, queryInput, workflowActor } from "@/server/data/workflow-access";

export async function GET(request: Request) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["verified_scout", "player_guardian"]);
    await consumeLimit(`trial:read:${actor.userId}`, 60, 60_000);
    const page = await listInvites(actor, queryInput(pageQuery, new URL(request.url)), requestId);
    return listJson(page.data, page.nextCursor);
  });
}

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["verified_scout"], true);
    return json(await createInvite(actor, await readJson(request, inviteCommand), requestId), 201);
  });
}
