import { StadiumShowcase } from "@/components/stadium-showcase";

export default function Home() {
  return (
    <div className="shell">
      <StadiumShowcase />
      <section className="benchmarks" aria-labelledby="references">
        <h2 id="references">Initial Synthetic Calibration References</h2>
        <p>Sample scores illustrate how early calibration references compare drill results.</p>
        <dl className="reference-list">
          <div><dt>Acceleration</dt><dd>20 m sprint</dd></div>
          <div><dt>Change of direction</dt><dd>Illinois shuttle</dd></div>
          <div><dt>First touch</dt><dd>Wall pass</dd></div>
        </dl>
      </section>
    </div>
  );
}
