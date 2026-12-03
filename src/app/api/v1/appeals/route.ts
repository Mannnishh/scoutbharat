import { appealCommand, pageQuery } from "@/contracts/workflows";
import { listAppeals, openAppeal } from "@/server/data/appeals";
import { handleRequest, json, readJson } from "@/server/data/http";
import { consumeLimit } from "@/server/data/rate-limit";
import { listJson, queryInput, workflowActor } from "@/server/data/workflow-access";

export async function GET(request: Request) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["player_guardian", "admin"]);
    await consumeLimit(`appeal:read:${actor.userId}`, 60, 60_000);
    const page = await listAppeals(actor, queryInput(pageQuery, new URL(request.url)), requestId);
    return listJson(page.data, page.nextCursor);
  });
}

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["player_guardian"], true);
    return json(await openAppeal(actor, await readJson(request, appealCommand), requestId), 201);
  });
}
