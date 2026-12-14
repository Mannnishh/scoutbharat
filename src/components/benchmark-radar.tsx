import { drillLabels, referenceHeading, type Drill } from "@/domain/benchmarks";
import type { TrustTier } from "@/domain/trust";
import { drills } from "@/db/schema/constants";

type Score = { drill: Drill; percentile: number | null; tier: TrustTier };
const center = 105;
const radius = 66;
const point = (index: number, value: number) => {
  const angle = -Math.PI / 2 + index * 2 * Math.PI / 3;
  return [center + radius * value / 100 * Math.cos(angle), center + radius * value / 100 * Math.sin(angle)] as const;
};

export function BenchmarkRadar({ scores }: { scores: Score[] }) {
  const axes = drills.map((drill) => scores.find((score) => score.drill === drill));
  const plot = axes.map((score, index) => score?.percentile != null && score.tier !== "flagged_retest"
    ? point(index, score.percentile) : null);
  return (
    <section className="benchmark-radar" aria-labelledby="benchmark-references">
      <h2 id="benchmark-references">{referenceHeading}</h2>
      <svg viewBox="0 0 210 180" role="img" aria-labelledby="radar-title radar-description">
        <title id="radar-title">Three-axis benchmark radar</title>
        <desc id="radar-description">Percentiles for acceleration, change of direction, and first touch. Missing or flagged points are omitted. The table lists exact results.</desc>
        {[25, 50, 75, 100].map((value) => <polygon key={value}
          points={drills.map((_, index) => point(index, value).join(",")).join(" ")} fill="none" stroke="currentColor" opacity=".45" />)}
        {drills.map((drill, index) => {
          const [x, y] = point(index, 100);
          return <line key={drill} x1={center} y1={center} x2={x} y2={y} stroke="currentColor" opacity=".65" />;
        })}
        <text x="105" y="25" textAnchor="middle">Acceleration</text>
        <text x="205" y="160" textAnchor="end">Direction</text>
        <text x="5" y="160">First touch</text>
        {plot.every((value) => value !== null) && <polygon className="radar-fill"
          points={plot.map((value) => value?.join(",")).join(" ")} />}
        {plot.map((value, index) => {
          const next = plot[(index + 1) % plot.length];
          return value ? <g key={drills[index]}>
            {next && <line x1={value[0]} y1={value[1]} x2={next[0]} y2={next[1]} className="radar-trace" />}
            <circle cx={value[0]} cy={value[1]} r="4" className="radar-point" />
          </g> : null;
        })}
      </svg>
      <table>
        <caption className="sr-only">Synthetic drill percentiles and evidence confidence</caption>
        <thead><tr><th scope="col">Drill</th><th scope="col">Rank</th><th scope="col">Evidence</th></tr></thead>
        <tbody>{drills.map((drill, index) => {
          const score = axes[index];
          return <tr key={drill}><th scope="row">{drillLabels[drill]}</th>
            <td>{score?.percentile == null || score.tier === "flagged_retest" ? "—" : `P${Math.round(score.percentile)}`}</td>
            <td>{score?.tier ?? "No result"}</td></tr>;
        })}</tbody>
      </table>
    </section>
  );
}
