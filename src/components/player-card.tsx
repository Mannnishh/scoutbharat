"use client";

import type { PointerEvent } from "react";
import type { Drill } from "@/domain/benchmarks";
import type { TrustTier } from "@/domain/trust";

export type CardScore = { drill: Drill; percentile: number | null; tier: TrustTier };
const stats = [["sprint20", "SPR", "Sprint"], ["illinois", "AGI", "Agility"], ["wall_pass", "TCH", "First touch"]] as const;
const confidence = { review_ready: "Review ready", offline_queued: "Offline queued", flagged_retest: "Retest flagged" } as const;

export function TrustShield({ tier }: { tier: TrustTier }) {
  return <span className="trust-shield" data-tier={tier}>{confidence[tier]}</span>;
}

function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = event.currentTarget;
  const bounds = card.getBoundingClientRect();
  card.style.setProperty("--tilt-x", ((.5 - (event.clientY - bounds.top) / bounds.height) * 12) + "deg");
  card.style.setProperty("--tilt-y", (((event.clientX - bounds.left) / bounds.width - .5) * 14) + "deg");
}

function resetTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty("--tilt-x");
  event.currentTarget.style.removeProperty("--tilt-y");
}

export function PlayerCard({ initials, bracket, position, hub, scores = [], compact = false }: {
  initials: string; bracket: string; position: string; hub: string; scores?: CardScore[]; compact?: boolean;
}) {
  const measured = scores.filter((score) => score.tier !== "flagged_retest" && score.percentile !== null);
  const overall = measured.length ? Math.round(measured.reduce((total, score) => total + (score.percentile ?? 0), 0) / measured.length) : null;
  const tier = scores.some((score) => score.tier === "flagged_retest") ? "flagged_retest"
    : scores.some((score) => score.tier === "offline_queued") ? "offline_queued" : scores[0]?.tier;
  return <article className={"player-depth" + (compact ? " player-compact" : "")} onPointerMove={tilt} onPointerLeave={resetTilt}>
    <div className="player-card">
      <div className="card-mast"><p>ScoutBharat</p><span>Synthetic demo</span></div>
      <div className="card-field">
        <div className="card-rating" aria-label={overall === null ? "Overall percentile pending" : "Overall mean percentile " + overall}>
          <strong>{overall ?? "—"}</strong><span>OVR</span>
        </div>
        <svg className="card-crest" viewBox="0 0 64 72" aria-hidden="true">
          <path d="M4 5h56v39c0 11-14 19-28 24C18 63 4 55 4 44Z" fill="currentColor" opacity=".17"/>
          <path d="M4 5h56v39c0 11-14 19-28 24C18 63 4 55 4 44Z M12 15h40v30H12Z M32 15v30" fill="none" stroke="currentColor" strokeWidth="2"/>
          <circle cx="32" cy="30" r="8" fill="none" stroke="currentColor" strokeWidth="2"/>
          <text x="32" y="57" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">{hub.slice(0, 2).toUpperCase()}</text>
        </svg>
        <span className="position-shield">{position}</span>
      </div>
      <div className="card-identity"><h3>{initials} <span>{bracket} · {position}</span></h3><p>{hub}</p></div>
      <dl className="card-stats">{stats.map(([drill, short, label]) => {
        const result = measured.find((score) => score.drill === drill)?.percentile;
        return <div key={drill}><dt aria-label={label}>{short}</dt><dd>{result == null ? "—" : Math.round(result)}</dd>
          {result != null && <svg key={result} className="card-stat-bar" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
            <rect width="100" height="4" rx="2" /><rect width={result} height="4" rx="2" />
          </svg>}
        </div>;
      })}</dl>
      {tier ? <TrustShield tier={tier} /> : <span className="trust-shield">Awaiting capture</span>}
    </div>
  </article>;
}
