"use client";

import { useState } from "react";
import { PlayerCard, type CardScore } from "./player-card";

const drills = [
  { label: "20m Sprint", short: "Acceleration", note: "Two marks and a clear lane give every player the same 20-metre test.", path: "M54 113H263" },
  { label: "Illinois Agility", short: "Change of direction", note: "The same cone layout makes changes of direction comparable across grounds.", path: "M56 126 88 63 126 118 170 53 205 120 263 63" },
  { label: "Wall-Pass Box", short: "First touch", note: "A chalk box and a wall are enough to measure a controlled first touch.", path: "M114 125 220 53 240 53 151 125" },
] as const;
const clubs = [
  { city: "Imphal", state: "Manipur", initials: "L.T.", bracket: "U-17", position: "FWD", scores: [82, 76, 70] },
  { city: "Malappuram", state: "Kerala", initials: "M.P.", bracket: "U-15", position: "MID", scores: [73, 88, 82] },
  { city: "Margao", state: "Goa", initials: "R.N.", bracket: "U-19", position: "GK", scores: [80, 72, 83] },
  { city: "Gumla", state: "Jharkhand", initials: "J.B.", bracket: "U-13", position: "DEF", scores: [75, 81, 69] },
] as const;

export function StadiumShowcase() {
  const [drillIndex, setDrillIndex] = useState(0);
  const [clubIndex, setClubIndex] = useState(0);
  const drill = drills[drillIndex];
  const club = clubs[clubIndex];
  const scores: CardScore[] = (["sprint20", "illinois", "wall_pass"] as const).map((key, index) => ({
    drill: key, percentile: club.scores[index], tier: "review_ready",
  }));
  return <section className="stadium-showcase" aria-label="Interactive stadium and player showcase">
    <figure className="stadium-figure">
      <div className="stadium-scene">
        <div className="stadium-beam beam-left" aria-hidden="true" />
        <div className="stadium-beam beam-right" aria-hidden="true" />
        <div className="stadium-lamp lamp-left" aria-hidden="true" />
        <div className="stadium-lamp lamp-right" aria-hidden="true" />
        <div className="stadium-deck" aria-hidden="true">
          <svg className="stadium-lines" viewBox="0 0 320 180" preserveAspectRatio="none">
            <path d="M16 12H304V168H16Z M160 12V168 M16 49H63V131H16 M304 49H257V131H304 M16 68H38V112H16 M304 68H282V112H304" fill="none" stroke="currentColor"/>
            <circle cx="160" cy="90" r="26" fill="none" stroke="currentColor"/>
            <path key={drill.label} className="stadium-route" d={drill.path} fill="none" pathLength="100" />
          </svg>
          <span className="stadium-goal goal-far" /><span className="stadium-goal goal-near" />
          <span className="corner-flag flag-left" /><span className="corner-flag flag-right" />
        </div>
        <div className="pitch-hotspots" role="group" aria-label="Pitch hotspots">
          {drills.map(({ label }, index) => <button key={label} type="button" data-hotspot={index}
            aria-pressed={index === drillIndex} onClick={() => setDrillIndex(index)}><span aria-hidden="true">0{index + 1}</span>{label}</button>)}
        </div>
      </div>
      <figcaption aria-live="polite"><strong>{drill.short}</strong><span>{drill.note}</span></figcaption>
    </figure>
    <aside className="showcase-roster" aria-label="Synthetic player showcase">
      <PlayerCard {...club} hub={club.city + ", " + club.state} scores={scores} />
      <div className="hub-switch" role="group" aria-label="Grassroots hubs">
        {clubs.map((value, index) => <button key={value.city} type="button" aria-pressed={clubIndex === index}
          onClick={() => setClubIndex(index)}>{value.city}</button>)}
      </div>
    </aside>
  </section>;
}
