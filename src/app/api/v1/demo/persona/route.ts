import { personaSchema } from "@/contracts/demo";
import { requireCsrf, resolveDemoSession } from "@/server/auth/demo-session";
import { switchPersona } from "@/server/data/demo";
import { handleRequest, HttpError, json, readJson, requireOrigin } from "@/server/data/http";
import { consumeLimit } from "@/server/data/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    requireOrigin(request);
    const { persona } = await readJson(request, personaSchema);
    const current = await resolveDemoSession(request.headers);
    if (!current) throw new HttpError(401, "session_expired");
    requireCsrf(request.headers, current.projection.csrfToken);
    await consumeLimit(`demo:persona:${current.projection.workspaceId}`, 20, 60 * 1000);
    const { projection, response } = await switchPersona(current, persona, requestId);
    return json(projection, 200, response);
  });
}
