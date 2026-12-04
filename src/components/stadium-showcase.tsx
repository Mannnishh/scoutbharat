"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { canvasSurface, drawFootball } from "./football-canvas";
import { NightStadium } from "./night-stadium";
import { DrillField } from "./physics-pitch";
import { PlayerCard } from "./player-card";
import { useHydrated } from "./use-hydrated";

const drills = [
  { code: "sprint20", label: "20m Sprint", note: "Two marks and a clear lane give every player the same 20-metre test." },
  { code: "illinois", label: "Illinois Agility", note: "The same cone layout makes changes of direction comparable across grounds." },
  { code: "wall_pass", label: "Wall-Pass Box", note: "A chalk box and a wall are enough to measure a controlled first touch." },
] as const;
const districts = [
  { city: "Imphal", state: "Manipur", initials: "L.T.", bracket: "U-17", position: "FWD", scores: [82, 76, 70] },
  { city: "Malappuram", state: "Kerala", initials: "M.P.", bracket: "U-15", position: "MID", scores: [73, 88, 82] },
  { city: "Margao", state: "Goa", initials: "R.N.", bracket: "U-19", position: "GK", scores: [80, 72, 83] },
  { city: "Gumla", state: "Jharkhand", initials: "J.B.", bracket: "U-13", position: "DEF", scores: [75, 81, 69] },
] as const;
const layers = ["Live gesture and on-device pose", "22 cm scale and gravity check", "School UDISE+ and 12-player squad proof"] as const;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ramp = (value: number, from: number, to: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

function StadiumBall() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let metrics = canvasSurface(element);
    let visible = true;
    let frame = 0;
    let lastPaint = -100;
    const start = performance.now();

    function draw(now: number) {
      frame = 0;
      if (!metrics) return;
      const { context, width, height } = metrics;
      const progress = reduced.matches ? 0 : clamp((now - start) / 4200);
      if (now - lastPaint >= 32 || progress === 1) {
        const radius = Math.min(width, height) * .38;
        context.clearRect(0, 0, width, height);
        drawFootball(context, width / 2, height / 2, radius, .76 + 4.1 * ramp(progress, 0, 1));
        lastPaint = now;
      }
      if (visible && !reduced.matches && progress < 1) frame = requestAnimationFrame(draw);
    }
    function repaint() {
      cancelAnimationFrame(frame);
      lastPaint = -100;
      draw(performance.now());
    }
    const resize = new ResizeObserver(() => {
      metrics = canvasSurface(element);
      repaint();
    });
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) repaint();
      else cancelAnimationFrame(frame);
    });
    resize.observe(element);
    intersection.observe(element);
    reduced.addEventListener("change", repaint);
    repaint();
    return () => {
      resize.disconnect();
      intersection.disconnect();
      reduced.removeEventListener("change", repaint);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <canvas ref={canvas} className="stadium-football" aria-hidden="true" />;
}

export function StadiumShowcase() {
  const hydrated = useHydrated();
  const [drillIndex, setDrillIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [districtIndex, setDistrictIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drill = drills[drillIndex];
  const district = districts[districtIndex];

  useEffect(() => {
    const container = track.current;
    const pinned = stage.current;
    if (!container || !pinned) return;
    const motion = window.matchMedia("(min-width: 64rem) and (min-height: 42rem) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let previous = -1;

    function render() {
      frame = 0;
      if (!container || !pinned) return;
      const bounds = container.getBoundingClientRect();
      const offset = parseFloat(getComputedStyle(pinned).top) || 0;
      const progress = motion.matches ? clamp((offset - bounds.top) / Math.max(1, bounds.height - pinned.offsetHeight)) : 0;
      if (previous === progress) return;
      previous = progress;
      pinned.style.setProperty("--scroll", String(progress));
      pinned.style.setProperty("--spread", String(ramp(progress, .09, .56)));
      pinned.style.setProperty("--exit", String(ramp(progress, .74, 1)));
      pinned.dataset.beat = progress < .35 ? "calibrate" : progress < .72 ? "verify" : "passport";
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(render);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    window.addEventListener("scroll", schedule, { passive: true });
    motion.addEventListener("change", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      motion.removeEventListener("change", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <>
    <section className="stadium-arrival" aria-labelledby="stadium-title">
      <NightStadium />
      <div className="stadium-scrim" />
      <div className="shell arrival-layout">
        <div className="hero-copy arrival-copy">
          <p className="hero-kicker"><span aria-hidden="true" />Grassroots football · India</p>
          <h1 id="stadium-title">Every ground<br />has talent.</h1>
          <p>A football passport for players on every pitch, from school grounds to district trials.</p>
          <Link href="/demo" prefetch={false} className="button button-primary">Explore with a Guest Pass</Link>
        </div>
        <div className="arrival-ball">
          <div className="ball-shadow" aria-hidden="true" />
          <StadiumBall />
        </div>
        <section className="scene-passport" id="stadium-passports" aria-label="Sample player passports">
          <div className="pill-group district-tabs" role="group" aria-label="Grassroots hubs">
            {districts.map((item, index) => <button key={item.city} type="button" aria-pressed={districtIndex === index}
              disabled={!hydrated} onClick={() => setDistrictIndex(index)}>{item.city}</button>)}
          </div>
          <PlayerCard initials={district.initials} bracket={district.bracket} position={district.position}
            hub={district.city + ", " + district.state} scores={drills.map(({ code }, index) => ({
              drill: code, percentile: district.scores[index], tier: "review_ready",
            }))} />
          <p className="sr-only" role="status">{district.city} sample passport selected</p>
        </section>
      </div>
    </section>

    <div className="shell football-story" ref={track}>
      <div className="story-copy">
        <section className="story-beat beat-calibrate">
          <h2>Measure the ball.<br />Calibrate any ground.</h2>
          <p>Use a Size-5 ball as a 22 cm reference. Practise with the local camera HUD or try an offline drill with sample measurements.</p>
          <a href="/capture" className="button button-persona">Enter Drill Arena</a>
        </section>
        <section className="story-beat beat-verify">
          <h2>See how evidence is earned.</h2>
          <ol className="verification-notes">
            <li><strong>{layers[0]}</strong><span>Use a gesture cue before the drill. Camera practice stays on device.</span></li>
            <li><strong>{layers[1]}</strong><span>Scale and gravity explain why a benchmark may need a retest.</span></li>
            <li><strong>{layers[2]}</strong><span>School and squad pathways let players build on-field trust.</span></li>
          </ol>
          <div className="pill-group story-controls" role="group" aria-label="Pitch hotspots">
            {drills.map(({ label }, index) => <button key={label} type="button" aria-pressed={drillIndex === index}
              disabled={!hydrated} onClick={() => { setDrillIndex(index); setRun((value) => value + 1); }}>{label}</button>)}
          </div>
          <p className="drill-caption" aria-live="polite">{drill.note}</p>
        </section>
        <section className="story-beat beat-passport">
          <h2>From your pitch to district trials.</h2>
          <p>Explore sample passports and find open trials by state, age bracket, and position.</p>
          <div className="story-actions">
            <Link href="/trials" prefetch={false} className="button button-primary">Browse Open Trials</Link>
            <a href="#stadium-passports" className="button button-persona">View sample passports</a>
          </div>
        </section>
      </div>
      <div className="story-stage" ref={stage} data-beat="calibrate" aria-hidden="true">
        <div className="story-scene scene-pitch">
          <div className="pitch-atmosphere" />
          <div className="evidence-layers">
            {layers.map((label, index) => <div className="evidence-layer" key={label}>
              <span>0{index + 1}</span>{label}
            </div>)}
          </div>
          <div className="verification-pitch"><DrillField drill={drill.code} run={run} /></div>
        </div>
      </div>
    </div>
  </>;
}
