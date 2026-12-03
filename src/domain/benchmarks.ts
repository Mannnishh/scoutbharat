import type { bands, drills } from "@/db/schema/constants";

export type AgeBand = (typeof bands)[number];
export type Drill = (typeof drills)[number];
export const protocolVersion = "contest-v1";
export const referenceVersion = "initial-synthetic-v1";
export const referenceHeading = "Initial Synthetic Calibration References";

function calendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError("Expected ISO calendar date.");
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) throw new RangeError("Invalid calendar date.");
  return date;
}

export function ageBand(dob: string, cutoff: string): AgeBand | null {
  const birth = calendarDate(dob);
  const date = calendarDate(cutoff);
  // In a non-leap year a February 29 anniversary rolls to March 1.
  const anniversary = new Date(+birth);
  anniversary.setUTCFullYear(date.getUTCFullYear());
  const age = date.getUTCFullYear() - birth.getUTCFullYear() - Number(date < anniversary);
  if (age < 12 || age > 17) return null;
  if (age === 12) return "U-13";
  if (age <= 14) return "U-15";
  return age <= 16 ? "U-17" : "U-19";
}

export const drillLabels = {
  sprint20: "20 m sprint",
  illinois: "Illinois agility shuttle",
  wall_pass: "Wall-pass first touch",
} as const satisfies Record<Drill, string>;

const anchors: Record<AgeBand, Record<Drill, readonly [number, number, number]>> = {
  "U-13": { sprint20: [4500, 4000, 3500], illinois: [22000, 19500, 17000], wall_pass: [4, 9, 14] },
  "U-15": { sprint20: [4200, 3700, 3300], illinois: [21000, 18500, 16500], wall_pass: [5, 11, 16] },
  "U-17": { sprint20: [3900, 3500, 3100], illinois: [20000, 17500, 16000], wall_pass: [6, 12, 17] },
  "U-19": { sprint20: [3800, 3400, 3000], illinois: [19500, 17000, 15500], wall_pass: [7, 13, 18] },
};

export function percentile(band: AgeBand, drill: Drill, raw: number | null) {
  if (raw === null || !Number.isFinite(raw)) return null;
  const direction = drill === "wall_pass" ? 1 : -1;
  const [low, middle, high] = anchors[band][drill].map((value) => value * direction);
  const x = raw * direction;
  if (x <= low) return 10;
  if (x >= high) return 90;
  if (x <= middle) return 10 + 40 * (x - low) / (middle - low);
  return 50 + 40 * (x - middle) / (high - middle);
}
