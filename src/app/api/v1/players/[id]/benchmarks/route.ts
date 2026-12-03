import { z } from "zod";
import { benchmarkCommand } from "@/contracts/benchmarks";
import { APP_BODY_BYTES, handleRequest, HttpError, json, readJson } from "@/server/data/http";
import { captureInputError, playerActor, submitBenchmark } from "@/server/data/players";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) throw new HttpError(404, "passport_unavailable");
    const actor = await playerActor(request, true);
    const command = await readJson(request, benchmarkCommand, APP_BODY_BYTES, captureInputError);
    const mutationId = z.uuid().safeParse(request.headers.get("idempotency-key"));
    if (!mutationId.success) throw new HttpError(400, "invalid_idempotency_key");
    const result = await submitBenchmark(actor, id, mutationId.data, command, requestId);
    return json(result.data, result.created ? 201 : 200);
  });
}
