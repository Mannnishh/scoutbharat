import { z } from "zod";
import { bands, positions } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";

export const hubCode = z.enum(hubs.map(({ code }) => code));
export const displayName = z.string().trim().min(2).max(40).regex(/^[\p{L}\p{M}][\p{L}\p{M} .’'-]*$/u);
const credentials = {
  email: z.email().max(254).transform((value) => value.toLowerCase()).refine((value) => !value.endsWith("@scoutbharat.invalid")),
  password: z.string().min(12).max(128),
};
const identity = { ...credentials, displayName, hub: hubCode, adult: z.literal(true) };
const staff = { ...identity, organization: z.string().trim().min(2).max(80)
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}\p{N} .&’'()-]*$/u)
  .refine((value) => (value.match(/\p{N}/gu)?.length ?? 0) <= 4) };

export const signInSchema = z.strictObject(credentials);
export const signUpSchema = z.discriminatedUnion("role", [
  z.strictObject({ ...identity, role: z.literal("player_guardian"), bracket: z.enum(bands),
    position: z.enum(positions), guardianConsent: z.literal(true) }),
  z.strictObject({ ...staff, role: z.literal("coach_teacher") }),
  z.strictObject({ ...staff, role: z.literal("academy_scout") }),
]);
export const memberConsentSchema = z.strictObject({ action: z.literal("withdraw") });
export type SignUp = z.infer<typeof signUpSchema>;
