import type { AgeBand, Drill } from "./benchmarks";
import type { TrustTier } from "./trust";
import type { positions } from "@/db/schema/constants";

export const engineVersion = "tactical-v1";
const order = ["sprint20", "illinois", "wall_pass"] as const satisfies readonly Drill[];
export type Position = (typeof positions)[number];
type Evidence = { percentile: number | null; tier: TrustTier };
export type DossierInput = {
  engineVersion: typeof engineVersion;
  referenceVersion: string;
  bracket: AgeBand;
  position: Position;
  drills: Record<Drill, Evidence | null>;
};

const checks: Record<Position, readonly string[]> = {
  GK: ["Check ready position and lateral footwork.", "Observe distribution after a clean collection."],
  DEF: ["Observe recovery angles in a 1v1.", "Check the first pass after a regain."],
  MID: ["Observe scanning before receiving.", "Check first touch and passing under pressure."],
  FWD: ["Observe acceleration into space off the ball.", "Check finishing after a moving receive."],
};
const limitations = [
  "These are initial synthetic comparisons, not validated field norms.",
  "Benchmarks cover isolated drills. Observe decisions in play before drawing conclusions.",
];

export function buildDossier(input: DossierInput) {
  const observations = order.map((drill) => {
    const evidence = input.drills[drill];
    const value = evidence?.percentile;
    const usable = value != null && Number.isFinite(value) && value >= 0 && value <= 100 && evidence?.tier !== "flagged_retest";
    const label = !usable ? "Retest before interpretation"
      : value >= 75 ? "Relative strength"
      : value >= 40 ? "Typical range" : "Development observation";
    return { drill, label, percentile: usable ? value : null, tier: evidence?.tier ?? null };
  });
  return {
    engineVersion: input.engineVersion, referenceVersion: input.referenceVersion, bracket: input.bracket, position: input.position,
    observations, trialChecks: [...checks[input.position]],
    limitations: observations.some(({ tier }) => tier === "offline_queued")
      ? [...limitations, "Repeat lower-confidence offline evidence in a supervised setting."] : [...limitations],
  };
}
