import { personas, startSchema } from "@/contracts/demo";
import { getAuth } from "@/server/auth/auth";
import { provisionDemo } from "@/server/data/demo";
import { handleRequest, HttpError, json, readJson, requireOrigin } from "@/server/data/http";
import { consumeLimit, networkScope } from "@/server/data/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    requireOrigin(request);
    const { persona } = await readJson(request, startSchema);
    if (request.headers.has("cookie") && await getAuth().api.getSession({ headers: request.headers })) {
      throw new HttpError(409, "workspace_active");
    }
    await consumeLimit(`demo:start:network:${networkScope(request.headers)}`, 5, 60 * 60 * 1000);
    await consumeLimit("demo:start:global", 100, 24 * 60 * 60 * 1000);
    const { projection, response } = await provisionDemo(requestId, persona);
    return json({ ...projection, personas }, 201, response);
  });
}
