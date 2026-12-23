"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { PlayerCard } from "./player-card";
import { useHydrated } from "./use-hydrated";
import { sampleProfiles as districts } from "@/domain/sample-profiles";
import type { Persona } from "@/contracts/demo";

const WebGLStadium = dynamic(() => import("./stadium/stadium-webgl").catch(() => ({ default: () => null })), { ssr: false });
const chapters = ["home", "drills", "trials", "radar", "end"] as const;
const chapterLabels = ["Home", "Drills", "Districts", "Passport", "Join"];
const metrics = [
  { drill: "sprint20", label: "20 m Sprint", reference: "20 m sprint" },
  { drill: "illinois", label: "Illinois Agility", reference: "Illinois shuttle" },
  { drill: "wall_pass", label: "Wall Pass", reference: "Wall pass" },
] as const;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function PassportRating({ district }: { district: (typeof districts)[number] }) {
  return <div className="stadium-rating">
    <p className="stadium-sample-label">Sample Profile · Synthetic Calibration Percentile</p>
    <h2 id="stadium-radar">A passport in numbers.</h2>
    <p className="stadium-lede">Compare illustrative drill percentiles across four grassroots hubs.</p>
    <dl className="stadium-rating-bars">
      {metrics.map(({ label }, index) => <div key={label}>
        <dt>{label}</dt><dd>P{district.scores[index]}</dd>
        <svg viewBox="0 0 100 2" preserveAspectRatio="none" aria-hidden="true">
          <rect className="rating-rail" width="100" height="2" />
          <rect className="rating-value" width={district.scores[index]} height="2" />
        </svg>
      </div>)}
    </dl>
  </div>;
}

type Viewer = { mode: "signed-out" } | { mode: "member"; firstName?: string } | { mode: "guest"; persona: Persona };

export function StadiumShowcase({ viewer }: { viewer: Viewer }) {
  const ready = useHydrated();
  const [activeDistrict, setActiveDistrict] = useState(0);
  const activeHub = useRef(0);
  const [activeChapter, setActiveChapter] = useState<(typeof chapters)[number]>("home");
  function selectDistrict(index: number) { activeHub.current = index; setActiveDistrict(index); }
  const [enhance, setEnhance] = useState(false);
  const [renderer, setRenderer] = useState<"fallback" | "webgl">("fallback");
  const chapter = useRef(0);
  const story = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLDivElement>(null);
  const district = districts[activeDistrict];
  const signedOut = viewer.mode === "signed-out";
  const guest = viewer.mode === "guest";
  const scout = guest && viewer.persona === "scout";
  const primaryHref = signedOut ? "/demo" : scout ? "/scout" : "/capture";
  const primaryLabel = signedOut ? "Explore Guest Pass" : scout ? "Enter Scout Radar" : "Enter Drill Arena";
  const accountHref = guest ? "/demo" : "/join";
  const accountLabel = signedOut ? "Join free" : guest ? "Open Workspace" : "My Account";
  const endLabel = signedOut ? "Join" : guest ? "Workspace" : "Account";

  useEffect(() => {
    const root = story.current;
    const progress = indicator.current;
    if (!root || !progress) return;
    const sections = chapters.map((id) => root.querySelector<HTMLElement>(`#${id}`)!);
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
      const active = chapters[Math.floor(current)];
      root.dataset.chapter = active;
      setActiveChapter(active);
      const position = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
      progress.style.setProperty("--page-progress", String(position));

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
  <div className="stadium-story" ref={story} data-chapter={activeChapter} data-active-hub={activeDistrict}>
    <div className="stadium-backdrop" data-renderer={renderer} aria-hidden="true">
      <div className="stadium-still" />
      {enhance && <WebGLStadium chapter={chapter} hub={activeHub} onMode={setRenderer} />}
      <div className="vig" />
    </div>
    <nav className="stadium-progress-rail" aria-label="Chapter progress">
      {chapters.map((id, index) => <a key={id} href={`#${id}`} aria-current={activeChapter === id ? "location" : undefined}><span className="sr-only">{id === "end" ? endLabel : chapterLabels[index]}</span><span aria-hidden="true" /></a>)}
    </nav>
    <div className="stadium-content">

    <section className="stadium-chapter stadium-home" id="home" aria-labelledby="stadium-title">
      <div className="stadium-copy">
        <p className="hero-kicker">{viewer.mode === "member" ? `Welcome back${viewer.firstName ? `, ${viewer.firstName}` : ""}` : "Grassroots football · India"}</p>
        <h1 id="stadium-title">
          <span className="stadium-line"><span>Every</span></span>{" "}
          <span className="stadium-line"><span>ground</span></span>{" "}
          <span className="stadium-line"><span>has talent.</span></span>
        </h1>
        <p className="stadium-lede">A football passport for players on every pitch, from school grounds to district trials.</p>
        <div className="stadium-cta">
          <a className="button button-primary" href={primaryHref}>{primaryLabel}</a>
          <a className="button button-persona" href={accountHref}>{accountLabel}</a>
          <a className="stadium-text-link" href="/trials">Browse Open Trials</a>
        </div>
        <nav className="stadium-chapter-nav" aria-label="Landing chapters">
          <a href="#drills">Drills</a><a href="#trials">Districts</a><a href="#radar">Passport</a><a href="#end">{endLabel}</a>
        </nav>
      </div>
    </section>

    <section className="stadium-chapter stadium-drills" id="drills" aria-labelledby="stadium-drills">
      <div className="stadium-copy">
        <h2 id="stadium-drills">Train<br />where<br />you are.</h2>
        <p className="stadium-lede">Practise with your camera on device or run a guided simulation on any ground.</p>
        <a href="/capture" className="button button-primary">Enter Drill Arena</a>
        <aside className="stadium-references" aria-labelledby="references">
          <h3 id="references">Initial Synthetic Calibration References</h3>
          <ul>{metrics.map(({ reference }) => <li key={reference}>{reference}</li>)}</ul>
        </aside>
      </div>
    </section>

    <section id="trials" className="stadium-chapter stadium-trials" aria-labelledby="stadium-trials">
      <div className="stadium-towns">
        <div className="stadium-town-copy">
          <h2 id="stadium-trials">Find your next trial.</h2>
          <p className="stadium-lede">Explore district trial listings by state, age bracket and position.</p>
          <a className="button button-primary" href="/trials">Browse Open Trials</a>
        </div>
        <ul className="stadium-town-track" aria-label="Grassroots hubs">
          {districts.map(({ city, state, stateCode }, index) => <li key={city}><a href={`/trials?state=${stateCode}`} className="district-tile" data-active={activeDistrict === index} onPointerEnter={(event) => { if (event.pointerType === "mouse") selectDistrict(index); }} onFocus={() => selectDistrict(index)} onClick={() => selectDistrict(index)}><strong>{city}</strong><span>{state}</span></a></li>)}
        </ul>
      </div>
    </section>

    <section className="stadium-chapter stadium-radar" id="radar" aria-labelledby="stadium-radar">
      <div className="stadium-passport">
        <PassportRating district={district} />
        <div className="stadium-passport-card">
          <div className="stadium-hubs" role="group" aria-label="Grassroots hubs">
            {districts.map(({ city }, index) => <button type="button" key={city} className="button button-persona"
              disabled={!ready} aria-pressed={activeDistrict === index} onClick={() => selectDistrict(index)}>{city}</button>)}
          </div>
          <div className="stadium-card-transition" key={district.city}><PlayerCard initials={district.initials} bracket={district.bracket} position={district.position}
            hub={`${district.city}, ${district.state}`} scores={metrics.map(({ drill }, index) => ({
              drill, percentile: district.scores[index], tier: "review_ready",
            }))} /></div>
          <a className="button button-persona" href="/scout">Explore Scout Radar</a>
          <p className="sr-only" role="status">{district.city} sample passport selected</p>
        </div>
      </div>
    </section>

    <section className="stadium-chapter stadium-end" id="end" aria-labelledby="stadium-end">
      <div className="stadium-copy">
        <h2 id="stadium-end">Your pitch<br />is waiting.</h2>
        <p className="stadium-lede">{signedOut ? "Create your free player passport." : guest ? "Return to your guest workspace." : "Manage your account and keep practising."}</p>
        <a href={accountHref} className="button button-primary">{accountLabel}</a>
      </div>
    </section>
    </div>
  </div>
  </>;
}
