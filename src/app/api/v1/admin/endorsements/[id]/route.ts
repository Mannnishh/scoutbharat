import { adminEndorsementCommand } from "@/contracts/workflows";
import { adjudicateEndorsement } from "@/server/data/appeals";
import { handleRequest, json, readJson } from "@/server/data/http";
import { adminActor, validId } from "@/server/data/workflow-access";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const actor = await adminActor(request);
    return json(await adjudicateEndorsement(actor, validId((await params).id), await readJson(request, adminEndorsementCommand), requestId));
  });
}
