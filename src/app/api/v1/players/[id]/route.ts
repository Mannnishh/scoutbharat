import { z } from "zod";
import { handleRequest, HttpError, json } from "@/server/data/http";
import { playerActor, readPassport } from "@/server/data/players";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRequest(async () => {
    const { id } = await params;
    if (!z.uuid().safeParse(id).success) throw new HttpError(404, "passport_unavailable");
    return json(await readPassport(await playerActor(request), id));
  });
}
