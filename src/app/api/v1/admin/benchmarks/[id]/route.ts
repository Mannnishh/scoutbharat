import { adminBenchmarkCommand } from "@/contracts/workflows";
import { adjudicateBenchmark } from "@/server/data/appeals";
import { handleRequest, json, readJson } from "@/server/data/http";
import { adminActor, validId } from "@/server/data/workflow-access";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const actor = await adminActor(request);
    return json(await adjudicateBenchmark(actor, validId((await params).id), await readJson(request, adminBenchmarkCommand), requestId));
  });
}
