/* eslint-disable @next/next/no-html-link-for-pages -- Document navigation applies the camera policy for the destination route. */
"use client";

import { useState } from "react";
import { useHydrated } from "./use-hydrated";

export function SiteNavigation({ accountLabel }: { accountLabel: string }) {
  const [expanded, setExpanded] = useState(true);
  const ready = useHydrated();
  return <>
    <button className="nav-toggle" type="button" aria-controls="site-primary-navigation" aria-expanded={expanded}
      disabled={!ready} onClick={() => setExpanded((value) => !value)}>
      <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
        {expanded ? <path d="m4 4 12 12M16 4 4 16" /> : <path d="M2 5h16M2 10h16M2 15h16" />}
      </svg>
      Menu
    </button>
    <nav className="primary-nav" aria-label="Main navigation" id="site-primary-navigation" data-expanded={expanded}>
      <a className="nav-link" href="/">Home</a>
      <a className="nav-link" href="/capture">Drill Arena</a>
      <a className="nav-link" href="/trials">Open Trials</a>
      <a className="nav-link" href="/scout">Scout Radar</a>
    </nav>
    <nav className="entry-nav" aria-label="Account access">
      <a className="nav-link" href="/demo">Guest Pass</a>
      <a className="nav-entry" href="/join">{accountLabel}</a>
    </nav>
  </>;
}
