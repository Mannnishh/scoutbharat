import { inviteAction } from "@/contracts/workflows";
import { handleRequest, json, readJson } from "@/server/data/http";
import { updateInvite } from "@/server/data/invites";
import { validId, workflowActor } from "@/server/data/workflow-access";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["verified_scout", "player_guardian"], true);
    return json(await updateInvite(actor, validId((await params).id), await readJson(request, inviteAction), requestId));
  });
}
