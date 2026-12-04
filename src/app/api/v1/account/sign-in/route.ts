import { signInSchema } from "@/contracts/membership";
import { credentialInput, signInMember } from "@/server/auth/membership";
import { handleRequest, json } from "@/server/data/http";

export async function POST(request: Request) {
  return handleRequest(async () => {
    const input = await credentialInput(request, signInSchema, "sign_in");
    return json({ signedIn: true }, 200, await signInMember(input));
  });
}
