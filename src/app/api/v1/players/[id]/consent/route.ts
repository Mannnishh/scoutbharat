import { z } from "zod";
import { consentCommand } from "@/contracts/benchmarks";
import { handleRequest, HttpError, json, readJson } from "@/server/data/http";
import { changeConsent, playerActor } from "@/server/data/players";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async (requestId) => {
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) throw new HttpError(404, "passport_unavailable");
    const actor = await playerActor(request, true);
    return json(await changeConsent(actor, id, await readJson(request, consentCommand), requestId));
  });
}
