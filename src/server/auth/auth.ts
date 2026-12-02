import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import * as schema from "@/db/schema";
import { getDb } from "@/server/data/db";
import { authOrigin, authSecret } from "./config";
import { authModelOptions } from "./options";

function createAuth() {
  const origin = authOrigin();
  return betterAuth({
    ...authModelOptions,
    appName: "ScoutBharat",
    // Adapter failures can include SQL parameters such as a session token.
    logger: { disabled: true },
    baseURL: origin,
    secret: authSecret(),
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema: {
        users: schema.users,
        sessions: schema.sessions,
        accounts: schema.accounts,
        verifications: schema.verifications,
        auth_rate_limits: schema.authRateLimits,
      },
    }),
    emailAndPassword: { enabled: true, disableSignUp: true },
    trustedOrigins: [origin],
    advanced: {
      useSecureCookies: origin.startsWith("https:"),
      ipAddress: { disableIpTracking: true },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  auth ??= createAuth();
  return auth;
}
