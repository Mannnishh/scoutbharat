import Link from "next/link";

export default function Home() {
  return (
    <div className="shell">
      <section className="home-hero">
        <div className="hero-copy">
          <h1>Every ground<br />has talent.</h1>
          <p>A football passport for players across India, from school grounds to district trials.</p>
          <Link href="/demo" className="button button-primary">Explore the contest demo</Link>
        </div>
        <figure className="pitch-figure">
          <div className="pitch-drawing" aria-hidden="true">
            <div className="pitch-line pitch-left" /><div className="pitch-line pitch-right" />
            <div className="pitch-line pitch-half" /><div className="pitch-circle" />
            <span className="chalk-marker marker-start" /><span className="chalk-marker marker-finish" />
            <span className="sprint-line" />
          </div>
          <figcaption><span>20 m sprint</span><span>Illustrative drill setup</span></figcaption>
        </figure>
      </section>
      <section className="benchmarks" aria-labelledby="references">
        <h2 id="references">Initial Synthetic Calibration References</h2>
        <p>Demo scores are invented. They are never used to select real players.</p>
        <dl className="reference-list">
          <div><dt>Acceleration</dt><dd>20 m sprint</dd></div>
          <div><dt>Change of direction</dt><dd>Illinois shuttle</dd></div>
          <div><dt>First touch</dt><dd>Wall pass</dd></div>
        </dl>
      </section>
    </div>
  );
}
