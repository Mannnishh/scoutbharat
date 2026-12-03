import { endorsementCommand } from "@/contracts/workflows";
import { createEndorsement } from "@/server/data/endorsements";
import { handleRequest, json, readJson } from "@/server/data/http";
import { validId, workflowActor } from "@/server/data/workflow-access";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const actor = await workflowActor(request, ["player_guardian", "coach_teacher"], true);
    return json(await createEndorsement(actor, validId((await params).id), await readJson(request, endorsementCommand), requestId), 201);
  });
}
