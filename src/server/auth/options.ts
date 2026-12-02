import type { BetterAuthOptions } from "better-auth";

export const authModelOptions = {
  user: {
    modelName: "users",
    additionalFields: {
      role: { type: "string", required: true, input: false, returned: false },
      workspaceId: { type: "string", required: true, input: false, returned: false },
      academyId: { type: "string", required: false, input: false, returned: false },
      schoolUdiseCode: { type: "string", required: false, input: false, returned: false },
      verificationState: { type: "string", required: true, input: false, returned: false },
      verifiedAt: { type: "date", required: false, input: false, returned: false },
    },
  },
  session: {
    modelName: "sessions",
    expiresIn: 24 * 60 * 60,
    disableSessionRefresh: true,
    cookieCache: { enabled: false },
  },
  account: { modelName: "accounts", accountLinking: { enabled: false } },
  verification: { modelName: "verifications" },
  rateLimit: { enabled: true, storage: "database", modelName: "auth_rate_limits", window: 60, max: 60 },
} satisfies BetterAuthOptions;
