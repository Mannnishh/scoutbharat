import Link from "next/link";
import { StadiumShowcase } from "@/components/stadium-showcase";

export default function Home() {
  return (
    <div className="shell">
      <section className="home-hero matchday-hero">
        <div className="hero-copy">
          <p className="hero-kicker"><span aria-hidden="true" /> Grassroots football · India</p>
          <h1>Every ground<br />has talent.</h1>
          <p>From school grounds to district trials. Standardised drills give players a way to show what they can do, even without a club connection.</p>
          <Link href="/demo" className="button button-primary">Explore the contest demo</Link>
        </div>
        <StadiumShowcase />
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
