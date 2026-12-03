import { scoutQuery } from "@/contracts/workflows";
import { handleRequest } from "@/server/data/http";
import { consumeLimit } from "@/server/data/rate-limit";
import { findProspects } from "@/server/data/scout";
import { listJson, queryInput, workflowActor } from "@/server/data/workflow-access";

export async function GET(request: Request) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["verified_scout"]);
    const query = queryInput(scoutQuery, new URL(request.url));
    await consumeLimit(`scout:read:${actor.userId}`, 60, 60_000);
    const page = await findProspects(actor, query, requestId);
    return listJson(page.data, page.nextCursor);
  });
}
