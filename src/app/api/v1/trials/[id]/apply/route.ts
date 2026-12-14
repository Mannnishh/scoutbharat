import { applyTrialSchema } from "@/contracts/open-trials";
import { handleRequest, json, readJson } from "@/server/data/http";
import { applyToTrial, writeTrialActor } from "@/server/data/open-trials";
import { validId } from "@/server/data/workflow-access";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const actor = await writeTrialActor(request);
    await readJson(request, applyTrialSchema);
    const { created } = await applyToTrial(actor, validId((await params).id), requestId);
    return json({ applied: true }, created ? 201 : 200);
  });
}
