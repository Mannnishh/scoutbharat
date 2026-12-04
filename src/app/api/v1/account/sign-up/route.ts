import { signUpSchema } from "@/contracts/membership";
import { credentialInput, registerMember, signInMember } from "@/server/auth/membership";
import { handleRequest, json } from "@/server/data/http";

export async function POST(request: Request) {
  return handleRequest(async (requestId) => {
    const input = await credentialInput(request, signUpSchema, "sign_up");
    await registerMember(input, requestId);
    return json({ signedIn: true }, 201, await signInMember({ email: input.email, password: input.password }));
  });
}
