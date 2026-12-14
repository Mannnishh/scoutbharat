import { getAuth } from "@/server/auth/auth";
import { requireCsrf, resolveDemoSession } from "@/server/auth/demo-session";
import { resolveMemberSession } from "@/server/auth/member-session";
import { AUTH_BODY_BYTES, handleRequest, HttpError, json, readJson, requireOrigin } from "@/server/data/http";
import { z } from "zod";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRequest(async () => {
    switch (new URL(request.url).pathname) {
      case "/api/auth/ok": return json({ status: "ok" });
      case "/api/auth/get-session": {
        const session = await resolveDemoSession(request.headers);
        return json(session?.projection ?? null);
      }
      default: throw new HttpError(404, "auth_route_unavailable");
    }
  });
}

export async function POST(request: Request) {
  return handleRequest(async () => {
    requireOrigin(request);
    await readJson(request, z.strictObject({}), AUTH_BODY_BYTES);
    if (new URL(request.url).pathname !== "/api/auth/sign-out") throw new HttpError(404, "auth_route_unavailable");
    const session = await resolveDemoSession(request.headers);
    const csrf = session?.projection.csrfToken ?? (await resolveMemberSession(request.headers))?.csrfToken;
    if (!csrf) throw new HttpError(401, "session_expired");
    requireCsrf(request.headers, csrf);
    const response = await getAuth().api.signOut({ headers: request.headers, asResponse: true });
    if (!response.ok) throw new HttpError(503, "session_unavailable");
    return json({ signedOut: true }, 200, response);
  });
}
