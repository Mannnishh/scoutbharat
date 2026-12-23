import { drillLabels, percentile, referenceHeading, type AgeBand, type Drill } from "./benchmarks";

export const wallPassDuration = 30_000;
export const selfTimedLabel = "Self-timed (device only · not scout-verified)";
export const motionThresholds = { Low: 12, Medium: 25, High: 45 } as const;

export function formatMilliseconds(ms: number) {
  const value = Math.max(0, Math.floor(ms));
  return `${String(Math.floor(value / 60_000)).padStart(2, "0")}:${String(Math.floor(value / 1000) % 60).padStart(2, "0")}.${String(value % 1000).padStart(3, "0")}`;
}

export function addSplit(splits: readonly number[], elapsed: number) {
  const value = Math.max(0, Math.round(elapsed));
  return [...splits, Math.max(value, splits.at(-1) ?? 0)];
}

export type PracticeEntry = { drill: Drill; band: AgeBand; raw: number; rank: number; splits: number[] };

export function practiceEntry(band: AgeBand, drill: Drill, raw: number, splits: number[] = []): PracticeEntry | null {
  if (!Number.isFinite(raw) || raw < 0 || (drill !== "wall_pass" && raw <= 0)) return null;
  const value = Math.round(raw);
  if (drill !== "wall_pass" && value === 0) return null;
  return { band, drill, raw: value, rank: Math.round(percentile(band, drill, value)!), splits: [...splits] };
}

export function measurementLabel(entry: PracticeEntry) {
  return entry.drill === "wall_pass" ? `${entry.raw} passes / 30 s` : `${entry.raw} ms (${formatMilliseconds(entry.raw)})`;
}

export function practiceSummary(entries: readonly PracticeEntry[]) {
  return entries.length ? [referenceHeading, ...entries.map((entry) => `${drillLabels[entry.drill]} · ${entry.band} comparison · ${measurementLabel(entry)} · P${entry.rank} · ${selfTimedLabel}${entry.splits.length ? ` · Splits: ${entry.splits.join(", ")} ms` : ""}`)].join("\n") : "";
}

export type MotionGate = { phase: "arming" | "ready" | "running" | "complete"; deadline: number; above: boolean };

export function armMotionGate(now: number): MotionGate {
  return { phase: "arming", deadline: now + 3000, above: true };
}

export function sampleMotionGate(gate: MotionGate, now: number, activity: number, threshold: number): {
  gate: MotionGate; action: "start" | "stop" | null;
} {
  const above = activity >= threshold;
  if (gate.phase === "arming") {
    return { gate: now < gate.deadline ? gate : { phase: "ready", deadline: now, above }, action: null };
  }
  if (gate.phase === "complete") return { gate, action: null };
  const crossed = above && !gate.above;
  if (crossed && now >= gate.deadline) {
    return gate.phase === "ready"
      ? { gate: { phase: "running", deadline: now + 1000, above }, action: "start" }
      : { gate: { phase: "complete", deadline: now, above }, action: "stop" };
  }
  return { gate: { ...gate, above }, action: null };
}
