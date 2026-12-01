import { z } from "zod";

export const personas = ["guardian", "teacher", "scout"] as const;
export type Persona = (typeof personas)[number];

export const personaDetails = {
  guardian: { label: "Guardian", role: "player_guardian", description: "Manages a synthetic player's sharing permissions." },
  teacher: { label: "PT teacher", role: "coach_teacher", description: "Represents the school endorsement pathway." },
  scout: { label: "Academy scout", role: "verified_scout", description: "Represents a verified academy in this workspace." },
} as const satisfies Record<Persona, { label: string; role: string; description: string }>;

export const startSchema = z.strictObject({});
export const personaSchema = z.strictObject({ persona: z.enum(personas) });

export const demoSessionSchema = z.object({
  workspaceId: z.uuid(),
  persona: z.enum(personas),
  expiresAt: z.iso.datetime(),
  csrfToken: z.string(),
});
export type DemoSession = z.infer<typeof demoSessionSchema>;
