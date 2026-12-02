import type { tiers } from "@/db/schema/constants";

export type TrustTier = (typeof tiers)[number];
export const ballDiameterMetres = 0.22;

export function ballScaleErrorBp(diameters: readonly number[], groundMetresPerPixel: number) {
  if (diameters.length < 5 || !Number.isFinite(groundMetresPerPixel) || groundMetresPerPixel <= 0
    || diameters.some((value) => !Number.isFinite(value) || value <= 0)) return null;
  const sorted = [...diameters].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
  return Math.max(0, Math.min(10_000, Math.ceil(Math.abs(ballDiameterMetres / median / groundMetresPerPixel - 1) * 10_000 - 1e-9)));
}

export function gravityFit(samples: readonly { timeMs: number; heightM: number }[]) {
  if (samples.length < 10 || samples.some((sample, i) => !Number.isFinite(sample.timeMs)
    || !Number.isFinite(sample.heightM) || (i > 0 && sample.timeMs <= samples[i - 1].timeMs))) return null;
  const gravitySpanMs = samples[samples.length - 1].timeMs - samples[0].timeMs;
  if (gravitySpanMs < 350) return null;
  const points = samples.map(({ timeMs, heightM }) => ({ t: (timeMs - samples[0].timeMs) / 1000, y: heightM }));
  // Regress on t and t² after centering. Solve the two-variable normal equations.
  const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const tMean = mean(points.map(({ t }) => t));
  const squareMean = mean(points.map(({ t }) => t * t));
  const yMean = mean(points.map(({ y }) => y));
  let tt = 0, tq = 0, qq = 0, ty = 0, qy = 0;
  for (const { t, y } of points) {
    const a = t - tMean, b = t * t - squareMean, c = y - yMean;
    tt += a * a;
    tq += a * b;
    qq += b * b;
    ty += a * c;
    qy += b * c;
  }
  const determinant = tt * qq - tq * tq;
  if (determinant <= Number.EPSILON) return null;
  const linear = (ty * qq - qy * tq) / determinant;
  const quadratic = (tt * qy - tq * ty) / determinant;
  const rmse = Math.sqrt(mean(points.map(({ t, y }) =>
    (y - yMean - linear * (t - tMean) - quadratic * (t * t - squareMean)) ** 2)));
  return { gravityMmS2: Math.round(-2 * quadratic * 1000), gravityRmseMm: Math.max(0, Math.ceil(rmse * 1000 - 1e-9)),
    gravitySampleCount: samples.length, gravitySpanMs };
}

export interface QualitySummary {
  gestureResult: "pass" | "fail" | "unknown";
  scaleErrorBp: number | null;
  courseErrorBp: number | null;
  scaleObservationsMin: number | null;
  gravityMmS2: number | null;
  gravityRmseMm: number | null;
  gravitySampleCount: number | null;
  gravitySpanMs: number | null;
}

export function evaluateTrust(mode: "online" | "offline", summary: QualitySummary, challengeConsumed: boolean) {
  const flags: string[] = [];
  if (summary.gestureResult !== "pass" || (mode === "online" && !challengeConsumed)) flags.push("liveness");
  if (summary.scaleErrorBp === null || summary.scaleErrorBp > 1000
    || summary.scaleObservationsMin === null || summary.scaleObservationsMin < 5) flags.push("ball_scale");
  if (summary.courseErrorBp === null || summary.courseErrorBp > 500) flags.push("course_length");
  if (summary.gravityMmS2 === null || Math.abs(summary.gravityMmS2 - 9800) > 2000
    || summary.gravityRmseMm === null || summary.gravityRmseMm > 80
    || summary.gravitySampleCount === null || summary.gravitySampleCount < 10
    || summary.gravitySpanMs === null || summary.gravitySpanMs < 350) flags.push("gravity");
  const tier: TrustTier = flags.length ? "flagged_retest" : mode === "offline" ? "offline_queued" : "review_ready";
  return { tier, flags };
}
