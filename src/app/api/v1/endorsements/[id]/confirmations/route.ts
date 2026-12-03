import { confirmationCommand } from "@/contracts/workflows";
import { confirmEndorsement } from "@/server/data/endorsements";
import { handleRequest, json, readJson } from "@/server/data/http";
import { validId, workflowActor } from "@/server/data/workflow-access";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["player_guardian"], true);
    return json(await confirmEndorsement(actor, validId((await params).id), await readJson(request, confirmationCommand), requestId), 201);
  });
}
