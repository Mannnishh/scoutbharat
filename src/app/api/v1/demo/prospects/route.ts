import { prospectCommand } from "@/contracts/prospect";
import { handleRequest, json, readJson } from "@/server/data/http";
import { createProspect } from "@/server/data/prospects";
import { workflowActor } from "@/server/data/workflow-access";

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["player_guardian"], true);
    return json(await createProspect(actor, await readJson(request, prospectCommand), requestId), 201);
  });
}
