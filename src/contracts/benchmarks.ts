import { z } from "zod";
import { drills } from "@/db/schema/constants";
import { protocolVersion } from "@/domain/benchmarks";

export const gestureCodes = ["left_hand", "right_hand", "both_hands", "ball_at_waist"] as const;
export type GestureCode = (typeof gestureCodes)[number];
export const gestureLabels: Record<GestureCode, string> = {
  left_hand: "Raise your left hand",
  right_hand: "Raise your right hand",
  both_hands: "Raise both hands",
  ball_at_waist: "Hold the ball at waist height",
};
export const consentCommand = z.strictObject({
  action: z.enum(["share", "unshare", "withdraw"]),
  expectedVersion: z.number().int().positive(),
});
export const challengeCommand = z.strictObject({
  drill: z.enum(drills),
  protocolVersion: z.literal(protocolVersion),
});
const measurement = (min: number, max: number) => z.number().int().min(min).max(max);
const metric = (max: number) => measurement(0, max).nullable();
const qualitySummary = z.strictObject({
  gestureResult: z.enum(["pass", "fail", "unknown"]),
  scaleErrorBp: metric(10000),
  courseErrorBp: metric(10000),
  scaleObservationsMin: metric(120),
  gravityMmS2: metric(30000),
  gravityRmseMm: metric(1000),
  gravitySampleCount: metric(240),
  gravitySpanMs: metric(10000),
});
const benchmarkFields = {
  ...challengeCommand.shape,
  consentVersion: z.number().int().positive(),
  rawValue: measurement(0, 120000),
  qualitySummary,
  supersedesId: z.uuid().optional(),
};
export const benchmarkCommand = z.discriminatedUnion("captureMode", [
  z.strictObject({ ...benchmarkFields, captureMode: z.literal("offline") }),
  z.strictObject({ ...benchmarkFields, captureMode: z.literal("online"), challengeId: z.uuid(),
    nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }),
]).superRefine(({ drill, rawValue }, ctx) => {
  const limits = { sprint20: [1000, 30000], illinois: [5000, 120000], wall_pass: [0, 20] } as const;
  const [min, max] = limits[drill];
  if (rawValue < min || rawValue > max) ctx.addIssue({ code: "custom", message: "Measurement out of range.", path: ["rawValue"] });
});
export type BenchmarkCommand = z.infer<typeof benchmarkCommand>;
