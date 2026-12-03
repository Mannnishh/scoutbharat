import { appealAction } from "@/contracts/workflows";
import { updateAppeal } from "@/server/data/appeals";
import { handleRequest, json, readJson } from "@/server/data/http";
import { validId, workflowActor } from "@/server/data/workflow-access";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["player_guardian", "admin"], true);
    return json(await updateAppeal(actor, validId((await params).id), await readJson(request, appealAction), requestId));
  });
}
