import { issueCredentialForm, memberAccountsEnabled } from "@/server/auth/member-session";
import { handleRequest, HttpError, json } from "@/server/data/http";
import { consumeLimit, networkScope } from "@/server/data/rate-limit";

export async function GET(request: Request) {
  return handleRequest(async () => {
    if (!memberAccountsEnabled()) throw new HttpError(404, "route_unavailable");
    const site = request.headers.get("sec-fetch-site");
    if (site && site !== "same-origin") throw new HttpError(403, "invalid_origin");
    await consumeLimit(`member:form:${networkScope(request.headers)}`, 100, 60_000);
    const { csrfToken, cookie } = issueCredentialForm();
    const response = json({ csrfToken });
    response.headers.append("set-cookie", cookie);
    return response;
  });
}
