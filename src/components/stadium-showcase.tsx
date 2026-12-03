"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { canvasSurface, drawFootball } from "./football-canvas";
import { DrillField } from "./physics-pitch";
import { PlayerCard, type CardScore } from "./player-card";

const drills = [
  { code: "sprint20", label: "20m Sprint", short: "Acceleration", note: "Two marks and a clear lane give every player the same 20-metre test." },
  { code: "illinois", label: "Illinois Agility", short: "Change of direction", note: "The same cone layout makes changes of direction comparable across grounds." },
  { code: "wall_pass", label: "Wall-Pass Box", short: "First touch", note: "A chalk box and a wall are enough to measure a controlled first touch." },
] as const;
const districts = [
  { city: "Imphal", state: "Manipur", initials: "L.T.", bracket: "U-17", position: "FWD", scores: [82, 76, 70] },
  { city: "Malappuram", state: "Kerala", initials: "M.P.", bracket: "U-15", position: "MID", scores: [73, 88, 82] },
  { city: "Margao", state: "Goa", initials: "R.N.", bracket: "U-19", position: "GK", scores: [80, 72, 83] },
  { city: "Gumla", state: "Jharkhand", initials: "J.B.", bracket: "U-13", position: "DEF", scores: [75, 81, 69] },
] as const;
const layers = ["Live Gesture & On-Device Pose", "22 cm Scale & 9.8 m/s² Gravity Check", "School UDISE+ & 12-Player Squad Proof"] as const;
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const ramp = (value: number, from: number, to: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export function StadiumShowcase() {
  const [drillIndex, setDrillIndex] = useState(0);
  const [run, setRun] = useState(0);
  const [districtIndex, setDistrictIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drill = drills[drillIndex];
  const district = districts[districtIndex];
  const scores: CardScore[] = drills.map(({ code }, index) => ({
    drill: code, percentile: district.scores[index], tier: "review_ready",
  }));

  useEffect(() => {
    const container = track.current;
    const pinned = stage.current;
    const surface = canvas.current;
    if (!container || !pinned || !surface) return;

    const motion = window.matchMedia("(min-width: 64rem) and (min-height: 42rem) and (prefers-reduced-motion: no-preference)");
    let metrics: ReturnType<typeof canvasSurface>;
    let frame = 0;
    let dirty = true;
    let previous = -1;

    function render() {
      frame = 0;
      if (!container || !pinned || !surface) return;
      const resized = dirty;
      if (dirty) {
        metrics = canvasSurface(surface);
        dirty = false;
      }
      const bounds = container.getBoundingClientRect();
      const offset = parseFloat(getComputedStyle(pinned).top) || 0;
      const progress = motion.matches ? clamp((offset - bounds.top) / Math.max(1, bounds.height - pinned.offsetHeight)) : 0;
      if (previous === progress && !resized) return;
      previous = progress;
      const pitch = ramp(progress, .28, .42);
      const card = ramp(progress, .63, .78);
      pinned.style.setProperty("--scroll", String(progress));
      pinned.style.setProperty("--pitch", String(pitch));
      pinned.style.setProperty("--passport", String(card));
      pinned.style.setProperty("--spread", String(ramp(progress, .35, .62)));
      pinned.style.setProperty("--lock", String(motion.matches ? ramp(progress, .05, .28) : 1));
      pinned.dataset.beat = progress < .35 ? "calibrate" : progress < .7 ? "verify" : "passport";
      if (!metrics || (motion.matches && pitch > .999)) return;

      const { context, width, height } = metrics;
      const radius = Math.min(width, height) * .28;
      context.clearRect(0, 0, width, height);
      for (let index = 0; index < 46; index++) {
        const x = ((index * 73 % 103) / 103 * width + progress * (index % 4 + 2) * 13) % width;
        const y = (index * 37 % 97) / 97 * height;
        context.fillStyle = index % 6 === 0 ? "#ebd4a8a0" : "#d6e9d24e";
        context.fillRect(x, y - progress * 34, index % 5 === 0 ? 1.7 : 1, 1);
      }
      drawFootball(context, width / 2, height / 2, radius, .48 + 5.6 * progress);
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(render);
    }
    function resize() {
      dirty = true;
      schedule();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    observer.observe(container);
    window.addEventListener("scroll", schedule, { passive: true });
    motion.addEventListener("change", resize);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      motion.removeEventListener("change", resize);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div className="football-story" ref={track}>
    <div className="story-copy">
      <section className="story-beat beat-calibrate hero-copy">
        <p className="hero-kicker"><span aria-hidden="true" />Grassroots football · India</p>
        <h1>Every ground<br />has talent.</h1>
        <p>From school grounds to district trials, give players a way to demonstrate their ability without a club connection.</p>
        <Link href="/demo" prefetch={false} className="button button-primary">Explore the contest demo</Link>
        <h2>Measure the ball.<br />Calibrate any ground.</h2>
        <p>A Size-5 ball gives the simulation a 22 cm reference for scale. The contest uses synthetic measurements exclusively.</p>
      </section>
      <section className="story-beat beat-verify">
        <p className="story-label">The verification sequence</p>
        <h2>See how evidence is earned.</h2>
        <ol className="verification-notes">
          <li><strong>{layers[0]}</strong><span>A simulated gesture and pose cue illustrate the on-device workflow. The demo never opens the camera.</span></li>
          <li><strong>{layers[1]}</strong><span>Known scale and a gravity reference help explain why an attempt might need a retest.</span></li>
          <li><strong>{layers[2]}</strong><span>School and squad provenance give players more than one way to establish trust.</span></li>
        </ol>
        <div className="pill-group story-controls" role="group" aria-label="Pitch hotspots">
          {drills.map(({ label }, index) => <button key={label} type="button" aria-pressed={drillIndex === index}
            onClick={() => { setDrillIndex(index); setRun((value) => value + 1); }}>{label}</button>)}
        </div>
        <p className="drill-caption" aria-live="polite"><strong>{drill.short}</strong> · {drill.note}</p>
      </section>
      <section className="story-beat beat-passport">
        <p className="story-label">District player passports</p>
        <h2>A passport that travels.</h2>
        <p>See the same three drill results across four fictional players. What stays with each result is how it was earned.</p>
        <div className="pill-group story-controls" role="group" aria-label="Grassroots hubs">
          {districts.map((item, index) => <button key={item.city} type="button" aria-pressed={districtIndex === index}
            onClick={() => setDistrictIndex(index)}>{item.city}</button>)}
        </div>
        <p className="district-caption" aria-live="polite">{district.city}, {district.state} · Synthetic profile</p>
      </section>
    </div>
    <div className="story-stage" ref={stage} data-beat="calibrate">
      <div className="story-scene scene-football" aria-hidden="true">
        <div className="ball-atmosphere" />
        <canvas ref={canvas} className="stadium-football" />
        <svg className="ball-reticle" viewBox="0 0 300 300">
          <circle cx="150" cy="150" r="98" strokeDasharray="2 6"/>
          <path d="M39 106V71h35m152 0h35v35m0 88v35h-35m-152 0H39v-35M67 257h166m-166-5v10m166-10v10"/>
          <text x="150" y="280" textAnchor="middle">22 cm</text>
        </svg>
      </div>
      <div className="story-scene scene-pitch" aria-hidden="true">
        <div className="pitch-atmosphere" />
        <div className="evidence-layers">
          {[...layers].reverse().map((label, index) => <div className="evidence-layer" key={label}>
            <span>0{3 - index}</span>{label}
          </div>)}
          <div className="verification-pitch"><DrillField drill={drill.code} run={run} /></div>
        </div>
      </div>
      <div className="story-scene scene-passport">
        <PlayerCard initials={district.initials} bracket={district.bracket} position={district.position}
          hub={district.city + ", " + district.state} scores={scores} />
      </div>
    </div>
  </div>;
}
