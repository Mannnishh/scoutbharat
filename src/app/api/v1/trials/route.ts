import { openTrialSchema, trialFilters } from "@/contracts/open-trials";
import { handleRequest, json, readJson } from "@/server/data/http";
import { listOpenTrials, postOpenTrial, resolveTrialActor, writeTrialActor } from "@/server/data/open-trials";
import { consumeLimit, networkScope } from "@/server/data/rate-limit";
import { queryInput } from "@/server/data/workflow-access";

export async function GET(request: Request) {
  return handleRequest(async () => {
    await consumeLimit(`trials:list:${networkScope(request.headers)}`, 120, 60_000);
    const filters = queryInput(trialFilters, new URL(request.url));
    return json(await listOpenTrials(await resolveTrialActor(request.headers), filters));
  });
}

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    const actor = await writeTrialActor(request);
    const input = await readJson(request, openTrialSchema);
    return json(await postOpenTrial(actor, input, requestId), 201);
  });
}
