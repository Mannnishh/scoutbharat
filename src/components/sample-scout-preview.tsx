"use client";

import { useState } from "react";
import { bands, drills, positions } from "@/db/schema/constants";
import { drillLabels, referenceHeading } from "@/domain/benchmarks";
import { sampleProfiles } from "@/domain/sample-profiles";
import { PlayerCard } from "./player-card";
import { useHydrated } from "./use-hydrated";

export function SampleScoutPreview() {
  const ready = useHydrated();
  const [band, setBand] = useState("");
  const [position, setPosition] = useState("");
  const [district, setDistrict] = useState("");
  const profiles = sampleProfiles.filter((profile) => (!band || profile.bracket === band)
    && (!position || profile.position === position) && (!district || profile.city === district));
  return <div className="shell workflow-layout sample-scout">
    <header className="workflow-heading"><p className="section-tag">District prospects</p><h1>Scout Radar</h1>
      <div className="practice-callout"><p>Sample preview — open a Guest Scout workspace to filter full dossiers and send trial invites.</p>
        <a className="button button-primary" href="/demo">Guest Pass</a></div></header>
    <div className="radar-layout scout-layout">
      <section className="workflow-form radar-filters" aria-label="Sample filters">
        <label>Age bracket<select disabled={!ready} value={band} onChange={(event) => setBand(event.target.value)}><option value="">All brackets</option>{bands.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Position<select disabled={!ready} value={position} onChange={(event) => setPosition(event.target.value)}><option value="">All positions</option>{positions.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>District<select disabled={!ready} value={district} onChange={(event) => setDistrict(event.target.value)}><option value="">All districts</option>{sampleProfiles.map(({ city }) => <option key={city}>{city}</option>)}</select></label>
        <button className="button button-persona" type="button" disabled={!ready} onClick={() => { setBand(""); setPosition(""); setDistrict(""); }}>Reset filters</button>
      </section>
      <section aria-label="Sample scout results"><h2>{referenceHeading}</h2>
        <p role="status">{profiles.length} of {sampleProfiles.length} sample profiles</p>
        {profiles.length === 0 && <p>No sample profiles match. Try clearing a filter.</p>}
        <ul className="workflow-list scout-cards">{profiles.map((profile) => <li key={profile.city} className="dugout">
          <PlayerCard initials={profile.initials} bracket={profile.bracket} position={profile.position}
            hub={`${profile.city}, ${profile.state}`} scores={drills.map((drill, index) => ({ drill, percentile: profile.scores[index], tier: "review_ready" }))} compact illustrative />
          <dl className="score-strip">{drills.map((drill, index) => <div key={drill}><dt>{drillLabels[drill]}</dt><dd>P{profile.scores[index]}</dd>
            <meter min={0} max={100} value={profile.scores[index]} aria-label={`${drillLabels[drill]} percentile`} /></div>)}</dl>
        </li>)}</ul>
      </section>
    </div>
  </div>;
}
