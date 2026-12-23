/* eslint-disable @next/next/no-html-link-for-pages -- Document navigation applies the camera policy for the destination route. */
"use client";

import { useState, type ReactNode } from "react";
import { useHydrated } from "./use-hydrated";

export function SiteNavigation({ accountLabel, accountHref, accountAriaLabel, signedIn, workspace }: {
  accountLabel: string; accountHref: "/join" | "/demo"; accountAriaLabel?: string; signedIn: boolean; workspace?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const ready = useHydrated();
  return <>
    <button className="nav-toggle" type="button" aria-controls="site-navigation-drawer" aria-expanded={expanded}
      disabled={!ready} onClick={() => setExpanded((value) => !value)}>
      <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
        {expanded ? <path d="m4 4 12 12M16 4 4 16" /> : <path d="M2 5h16M2 10h16M2 15h16" />}
      </svg>
      Menu
    </button>
    <div className="nav-drawer" id="site-navigation-drawer" data-expanded={expanded}>
      <nav className="primary-nav" aria-label="Main navigation">
        <a className="nav-link" href="/">Home</a>
        <a className="nav-link" href="/capture">Drill Arena</a>
        <a className="nav-link" href="/trials">Open Trials</a>
        <a className="nav-link" href="/scout">Scout Radar</a>
      </nav>
      <nav className="entry-nav" aria-label="Account access">
        {!signedIn && accountHref !== "/demo" && <a className="nav-link" href="/demo">Guest Pass</a>}
        {workspace ?? <a className="nav-entry" href={accountHref} aria-label={accountAriaLabel}><span>{accountLabel}</span></a>}
      </nav>
    </div>
  </>;
}
