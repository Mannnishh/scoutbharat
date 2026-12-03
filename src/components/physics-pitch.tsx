import type { Drill } from "@/domain/benchmarks";

const paths = {
  sprint20: "M33 111H261",
  illinois: "M30 114 73 40 107 113 143 42 178 112 215 41 260 111",
  wall_pass: "M55 120 215 43 251 43 111 127",
} as const;

export function PhysicsPitch({ drill }: { drill: Drill }) {
  return <section className="telemetry dugout" aria-label="Synthetic pitch telemetry">
    <h2>Pitch telemetry</h2>
    <svg viewBox="0 0 288 152" role="img" aria-label="Selected drill path over a marked football practice field">
      <path className="telemetry-field" d="M11 12H277V140H11Z M144 12V140 M11 43H58V109H11 M277 43H230V109H277Z" />
      <circle cx="144" cy="76" r="20" className="telemetry-field"/>
      <path key={drill} className="telemetry-route" d={paths[drill]} pathLength="100" />
      <circle key={drill + "-ball"} className="telemetry-ball" data-drill={drill} cx="0" cy="0" r="3.5" />
      {drill === "illinois" && [73, 143, 215].map((x) => <path key={x} d={`M${x - 5} 44l5 -10 5 10z`} className="telemetry-cone"/>)}
    </svg>
    <div className="telemetry-metrics">
      <div><svg viewBox="0 0 100 50" aria-hidden="true"><circle cx="50" cy="19" r="14"/><path d="M36 40H64M36 35V45M64 35V45"/></svg><strong>22 cm</strong><span>Size-5 ball scale</span></div>
      <div><svg viewBox="0 0 100 50" aria-hidden="true"><path d="M5 44H95M9 41Q50 -22 91 41"/></svg><strong>9.8 m/s²</strong><span>Gravity reference</span></div>
    </div>
    <p>Calibration illustration based on synthetic measurements.</p>
  </section>;
}
