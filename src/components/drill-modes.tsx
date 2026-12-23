"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { DrillTimer } from "./drill-timer";
import { useHydrated } from "./use-hydrated";
import type { PracticeEntry } from "@/domain/practice-timer";

export function DrillModes({ expiresAt, children }: { expiresAt?: string; children?: ReactNode }) {
  const [mode, setMode] = useState<"practice" | "live" | "guided">(children ? "guided" : "practice");
  const [entries, setEntries] = useState<PracticeEntry[]>([]);
  const [generation, setGeneration] = useState(0);
  const ready = useHydrated();
  const record = useCallback((entry: PracticeEntry) => setEntries((previous) => [...previous, entry]), []);
  useEffect(() => {
    const clear = () => { setEntries([]); setGeneration((previous) => previous + 1); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) clear(); };
    window.addEventListener("pageshow", restored);
    const deadline = expiresAt ? window.setTimeout(clear, Math.max(0, Date.parse(expiresAt) - Date.now())) : undefined;
    return () => { window.removeEventListener("pageshow", restored); clearTimeout(deadline); };
  }, [expiresAt]);
  return <>
    <div className="drill-modes" role="group" aria-label="Drill mode">
      <button className="button button-persona" type="button" disabled={!ready} aria-pressed={mode === "practice"}
        onClick={() => setMode("practice")}>On-Device Drill Timer</button>
      <button className="button button-persona" type="button" disabled={!ready} aria-pressed={mode === "live"}
        onClick={() => setMode("live")}>Live Camera Mode</button>
      {children && <button className="button button-persona" type="button" disabled={!ready} aria-pressed={mode === "guided"}
        onClick={() => setMode("guided")}>Run Guided Simulation</button>}
    </div>
    {mode !== "guided" && <DrillTimer key={`${mode}-${generation}`} live={mode === "live"} expiresAt={expiresAt} entries={entries} onRecord={record} onClear={() => setEntries([])} />}
    {children && <div hidden={mode !== "guided"}>{children}</div>}
  </>;
}
