import { memberConsentSchema } from "@/contracts/membership";
import { requireCsrf } from "@/server/auth/demo-session";
import { resolveMemberSession } from "@/server/auth/member-session";
import { withdrawMemberConsent } from "@/server/auth/membership";
import { AUTH_BODY_BYTES, handleRequest, HttpError, json, readJson, requireOrigin } from "@/server/data/http";
import { consumeLimit } from "@/server/data/rate-limit";

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    requireOrigin(request);
    const actor = await resolveMemberSession(request.headers);
    if (!actor) throw new HttpError(401, "session_expired");
    requireCsrf(request.headers, actor.csrfToken);
    await readJson(request, memberConsentSchema, AUTH_BODY_BYTES);
    await consumeLimit(`member:consent:${actor.userId}`, 10, 60_000);
    await withdrawMemberConsent(actor, requestId);
    return json({ withdrawn: true });
  });
}
