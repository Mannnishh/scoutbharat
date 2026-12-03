import { z } from "zod";
import { challengeCommand } from "@/contracts/benchmarks";
import { APP_BODY_BYTES, handleRequest, HttpError, json, readJson } from "@/server/data/http";
import { captureInputError, issueChallenge, playerActor } from "@/server/data/players";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) throw new HttpError(404, "passport_unavailable");
    const actor = await playerActor(request, true);
    const { drill } = await readJson(request, challengeCommand, APP_BODY_BYTES, captureInputError);
    return json(await issueChallenge(actor, id, drill, requestId), 201);
  });
}
