"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import { canvasSurface, drawFootball } from "./football-canvas";
import { NightStadium } from "./night-stadium";
import { PlayerCard } from "./player-card";
import { useHydrated } from "./use-hydrated";

const WebGLStadium = dynamic(() => import("./stadium/stadium-webgl").catch(() => ({ default: () => null })), { ssr: false });
const chapters = ["home", "drills", "trials", "radar", "end"] as const;
const metrics = [
  { drill: "sprint20", label: "Speed", reference: "20 m sprint" },
  { drill: "illinois", label: "Agility", reference: "Illinois shuttle" },
  { drill: "wall_pass", label: "Technique", reference: "Wall pass" },
] as const;
const districts = [
  { city: "Imphal", state: "Manipur", initials: "L.T.", bracket: "U-17", position: "FWD", label: "forward", scores: [82, 76, 70] },
  { city: "Malappuram", state: "Kerala", initials: "M.P.", bracket: "U-15", position: "MID", label: "midfielder", scores: [73, 88, 82] },
  { city: "Margao", state: "Goa", initials: "R.N.", bracket: "U-19", position: "GK", label: "goalkeeper", scores: [80, 72, 83] },
  { city: "Gumla", state: "Jharkhand", initials: "J.B.", bracket: "U-13", position: "DEF", label: "defender", scores: [75, 81, 69] },
] as const;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function FallbackStadium() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    function paint() {
      if (!element) return;
      const surface = canvasSurface(element);
      if (!surface) return;
      const { context, width, height } = surface;
      drawFootball(context, width * .5, height * .5, Math.min(width, height) * .35, .81);
    }
    const observer = new ResizeObserver(paint);
    observer.observe(element);
    paint();
    return () => observer.disconnect();
  }, []);
  return <div className="stadium-still">
    <NightStadium />
    <canvas className="stadium-fallback-ball" ref={canvas} />
  </div>;
}

function PassportRating({ district }: { district: (typeof districts)[number] }) {
  const gradient = useId();
  const node = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLSpanElement>(null);
  const overall = Math.round(district.scores.reduce((sum: number, score) => sum + score, 0) / district.scores.length);
  useEffect(() => {
    const target = node.current;
    const count = figure.current;
    if (!target || !count) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function finish() {
      cancelAnimationFrame(frame);
      if (count) count.textContent = String(overall);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (motion.matches) return;
      target.dataset.reveal = "true";
      count.textContent = "0";
      const start = performance.now();
      function tick(now: number) {
        const t = clamp((now - start) / 1000);
        if (count) count.textContent = String(Math.round(overall * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }, { threshold: .3 });
    observer.observe(target);
    motion.addEventListener("change", finish);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", finish);
      cancelAnimationFrame(frame);
    };
  }, [overall]);
  return <div className="stadium-rating" ref={node}>
    <div className="stadium-overall">
      <span className="sr-only">Overall sample rating {overall}</span>
      <span className="stadium-score" ref={figure} aria-hidden="true">{overall}</span><small aria-hidden="true">OVR</small>
    </div>
    <p className="stadium-player">{district.initials}
      <span>{district.city}, {district.state} · {district.bracket} {district.label}</span>
    </p>
    <dl className="stadium-rating-bars">
      {metrics.map(({ label }, index) => <div key={label}>
        <dt>{label}</dt><dd>{district.scores[index]}</dd>
        <svg viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={`${gradient}-${index}`}><stop stopColor="#d6f6a6" /><stop offset="1" stopColor="#e9b04b" /></linearGradient></defs>
          <rect className="rating-rail" width="100" height="2" rx="1" />
          <rect className="rating-value" width={district.scores[index]} height="2" rx="1" fill={`url(#${gradient}-${index})`} />
        </svg>
      </div>)}
    </dl>
  </div>;
}

export function StadiumShowcase() {
  const ready = useHydrated();
  const [activeDistrict, selectDistrict] = useState(0);
  const [enhance, setEnhance] = useState(false);
  const [renderer, setRenderer] = useState<"fallback" | "webgl">("fallback");
  const chapter = useRef(0);
  const story = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLDivElement>(null);
  const district = districts[activeDistrict];

  useEffect(() => {
    const root = story.current;
    const progress = indicator.current;
    if (!root || !progress) return;
    const sections = chapters.map((id) => root.querySelector<HTMLElement>(`#${id}`)!);
    const towns = root.querySelector<HTMLElement>(".stadium-towns")!;
    const track = root.querySelector<HTMLElement>(".stadium-town-track")!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let timer = 0;
    let loaded = false;

    function render() {
      frame = 0;
      if (!root || !progress) return;
      const midpoint = innerHeight * .51;
      let current = 0;
      for (const [index, section] of sections.entries()) {
        const bounds = section.getBoundingClientRect();
        if (midpoint >= bounds.top) current = index + Math.min(.999, clamp((midpoint - bounds.top) / bounds.height));
      }
      chapter.current = current;
      root.dataset.chapter = chapters[Math.floor(current)];
      const header = parseFloat(getComputedStyle(towns).top) || 0;
      const districtBounds = sections[2].getBoundingClientRect();
      const clip = towns.clientWidth;
      const townProgress = reduce.matches ? 0 : clamp((header - districtBounds.top) / Math.max(1, districtBounds.height - towns.clientHeight));
      const travel = Math.max(0, track.scrollWidth - clip * .72);
      track.style.setProperty("--town-offset", `${-travel * townProgress}px`);
      towns.dataset.town = String(Math.min(3, Math.floor(townProgress * 4)));
      const position = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
      progress.style.setProperty("--page-progress", String(position));
      root.style.setProperty("--beam-shift", `${reduce.matches ? 0 : -position * 118}px`);
      root.dataset.moved = String(scrollY > 80);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(render);
    }
    function deferRenderer() {
      loaded = true;
      window.clearTimeout(timer);
      if (!reduce.matches) timer = window.setTimeout(() => setEnhance(true), 320);
    }
    function motionChange() {
      schedule();
      if (reduce.matches) {
        window.clearTimeout(timer);
        setEnhance(false);
        setRenderer("fallback");
      } else if (loaded) {
        deferRenderer();
      }
    }
    const size = new ResizeObserver(schedule);
    size.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduce.addEventListener("change", motionChange);
    if (document.readyState === "complete") deferRenderer();
    else window.addEventListener("load", deferRenderer, { once: true });
    schedule();
    return () => {
      size.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("load", deferRenderer);
      reduce.removeEventListener("change", motionChange);
    };
  }, []);

  return <>
  <div id="prog" ref={indicator} aria-hidden="true" />
  <div className="stadium-story" ref={story} data-chapter="home" data-moved="false">
    <div className="stadium-backdrop" data-renderer={renderer} aria-hidden="true">
      <FallbackStadium />
      {enhance && <WebGLStadium chapter={chapter} onMode={setRenderer} />}
      <div className="beam a" /><div className="beam b" />
      <div className="vig" /><div className="grain" />
    </div>
    <div className="cue" aria-hidden="true" />

    <section className="stadium-chapter stadium-home" id="home" aria-labelledby="stadium-title">
      <p className="hero-kicker">Grassroots football · India</p>
      <h1 id="stadium-title">
        <span className="stadium-line"><span>Every</span></span>{" "}
        <span className="stadium-line"><span>ground</span></span>{" "}
        <span className="stadium-line"><span>has talent.</span></span>
      </h1>
      <p className="stadium-lede">A football passport for players on every pitch, from school grounds to district trials.</p>
      <div className="stadium-cta">
        <a className="button button-primary" href="/join">Join free</a>
        <a className="button button-persona" href="/demo">Guest Pass</a>
        <a className="stadium-text-link" href="/trials">Find a trial</a>
      </div>
    </section>

    <section className="stadium-chapter stadium-drills" id="drills" aria-labelledby="stadium-drills">
      <h2 id="stadium-drills">Train<br />where<br />you are.</h2>
      <p className="stadium-lede">Practise with your camera on device or run a guided simulation on any ground.</p>
      <a href="/capture" className="button button-primary">Enter Drill Arena</a>
      <aside className="stadium-references" aria-labelledby="references">
        <h3 id="references">Initial Synthetic Calibration References</h3>
        <ul>{metrics.map(({ reference }) => <li key={reference}>{reference}</li>)}</ul>
      </aside>
    </section>

    <section id="trials" className="stadium-trials" aria-labelledby="stadium-trials">
      <div className="stadium-towns" data-town="0">
        <h2 className="sr-only" id="stadium-trials">Open district trials</h2>
        <ul className="stadium-town-track">{districts.map(({ city }) => <li key={city}>{city}</li>)}</ul>
        <div className="stadium-town-copy">
          <p className="stadium-lede">Explore district trial listings by state, age bracket and position.</p>
          <a className="button button-primary" href="/trials">Browse open trials</a>
        </div>
      </div>
    </section>

    <section className="stadium-chapter stadium-radar" id="radar" aria-labelledby="stadium-radar">
      <h2 className="sr-only" id="stadium-radar">Sample player passports</h2>
      <div className="stadium-passport">
        <PassportRating key={district.city} district={district} />
        <div className="stadium-passport-card">
          <div className="stadium-hubs" role="group" aria-label="Grassroots hubs">
            {districts.map(({ city }, index) => <button type="button" key={city} className="button button-persona"
              disabled={!ready} aria-pressed={activeDistrict === index} onClick={() => selectDistrict(index)}>{city}</button>)}
          </div>
          <PlayerCard initials={district.initials} bracket={district.bracket} position={district.position}
            hub={`${district.city}, ${district.state}`} scores={metrics.map(({ drill }, index) => ({
              drill, percentile: district.scores[index], tier: "review_ready",
            }))} />
          <a className="button button-persona" href="/scout">Explore Scout Radar</a>
          <p className="sr-only" role="status">{district.city} sample passport selected</p>
        </div>
      </div>
    </section>

    <section className="stadium-chapter stadium-end" id="end" aria-labelledby="stadium-end">
      <h2 id="stadium-end">Your pitch<br />is waiting.</h2>
      <p className="stadium-lede">Create your free player passport.</p>
      <a href="/join" className="button button-primary">Join free</a>
    </section>
  </div>
  </>;
}
