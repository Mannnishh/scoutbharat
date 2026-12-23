"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bands } from "@/db/schema/constants";
import { drillLabels, referenceHeading, type AgeBand, type Drill } from "@/domain/benchmarks";
import { addSplit, armMotionGate, formatMilliseconds, measurementLabel, motionThresholds, practiceEntry, practiceSummary,
  sampleMotionGate, selfTimedLabel, wallPassDuration, type MotionGate, type PracticeEntry } from "@/domain/practice-timer";
import { CameraPreview } from "./camera-preview";
import { useHydrated } from "./use-hydrated";

type Run = { startedAt: number; count: number; splits: number[] };

export function DrillTimer({ live, expiresAt, entries, onRecord, onClear }: {
  live: boolean; expiresAt?: string; entries: PracticeEntry[]; onRecord: (entry: PracticeEntry) => void; onClear: () => void;
}) {
  const ready = useHydrated();
  const [drill, setDrill] = useState<Drill>("sprint20");
  const [band, setBand] = useState<AgeBand>("U-17");
  const [run, setRun] = useState<Run | null>(null);
  const current = useRef<Run | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [count, setCount] = useState(0);
  const [splits, setSplits] = useState<number[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [showSummary, setShowSummary] = useState(false);
  const [cameraLive, setCameraLive] = useState(false);
  const [gateEnabled, setGateEnabled] = useState(false);
  const [threshold, setThreshold] = useState<keyof typeof motionThresholds>("Medium");
  const [gate, setGate] = useState<MotionGate | null>(null);
  const gateRef = useRef<MotionGate | null>(null);
  const [gateTime, setGateTime] = useState(3);
  const wall = drill === "wall_pass";

  const updateGate = useCallback((next: MotionGate | null) => {
    gateRef.current = next;
    setGate(next);
  }, []);

  const reset = useCallback(() => {
    current.current = null;
    setRun(null); setElapsed(0); setCount(0); setSplits([]);
    updateGate(null);
    setAnnouncement("Timer reset.");
  }, [updateGate]);

  const start = useCallback((now: number) => {
    if (current.current) return;
    const next = { startedAt: now, count: 0, splits: [] };
    current.current = next;
    setRun(next); setElapsed(0); setCount(0); setSplits([]);
    setAnnouncement(wall ? "Thirty-second count started." : "Stopwatch started.");
  }, [wall]);

  const finish = useCallback((now: number) => {
    const active = current.current;
    if (!active || (wall && now - active.startedAt < wallPassDuration)) return;
    const raw = wall ? active.count : now - active.startedAt;
    const entry = practiceEntry(band, drill, raw, active.splits);
    current.current = null;
    setRun(null);
    setElapsed(wall ? wallPassDuration : raw);
    updateGate(null);
    if (entry) {
      onRecord(entry);
      setAnnouncement(`${drillLabels[drill]} complete. ${measurementLabel(entry)}. P${entry.rank}. ${selfTimedLabel}.`);
    } else setAnnouncement("No measurable attempt. Start again.");
  }, [band, drill, onRecord, updateGate, wall]);

  const changeCount = useCallback((delta: number) => {
    const active = current.current;
    if (!active || !wall) return;
    const now = performance.now();
    if (now - active.startedAt >= wallPassDuration) { finish(now); return; }
    const nextCount = Math.max(0, active.count + delta);
    current.current = { ...active, count: nextCount };
    setCount(nextCount);
  }, [finish, wall]);

  function lap() {
    const active = current.current;
    if (!active || wall) return;
    const nextSplits = addSplit(active.splits, performance.now() - active.startedAt);
    current.current = { ...active, splits: nextSplits };
    setSplits(nextSplits);
    setAnnouncement(`Lap ${nextSplits.length}: ${formatMilliseconds(nextSplits.at(-1)!)}.`);
  }

  const manualToggle = useCallback(() => {
    updateGate(null);
    if (current.current) { if (!wall) finish(performance.now()); }
    else start(performance.now());
  }, [finish, start, updateGate, wall]);

  useEffect(() => {
    if (!run) return;
    const interval = window.setInterval(() => {
      const active = current.current;
      if (!active) return;
      const now = performance.now();
      if (wall && now - active.startedAt >= wallPassDuration) finish(now);
      else setElapsed(now - active.startedAt);
    }, 30);
    return () => clearInterval(interval);
  }, [finish, run, wall]);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('a, button, input, select, textarea, summary, [role="button"], [contenteditable]:not([contenteditable="false"])')) return;
      if (event.code !== "Space" && !(wall && event.key === "Enter")) return;
      event.preventDefault();
      if (wall && current.current) changeCount(1);
      else if (event.code === "Space") manualToggle();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [changeCount, manualToggle, wall]);

  const onLiveChange = useCallback((value: boolean) => {
    setCameraLive(value);
    if (!value) {
      if (gateRef.current?.phase === "running") reset();
      updateGate(null);
      setGateEnabled(false);
    }
  }, [reset, updateGate]);

  const onActivity = useCallback((activity: number, now: number) => {
    const active = gateRef.current;
    if (!active || wall) return;
    if (active.phase === "arming") setGateTime(Math.max(1, Math.ceil((active.deadline - now) / 1000)));
    const next = sampleMotionGate(active, now, activity, motionThresholds[threshold]);
    updateGate(next.gate);
    if (next.action === "start") start(now);
    if (next.action === "stop") finish(now);
  }, [finish, start, threshold, updateGate, wall]);

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(practiceSummary(entries));
      setCopyStatus("Summary copied."); setShowSummary(false);
    } catch {
      setShowSummary(true); setCopyStatus("Clipboard unavailable. Select and copy the summary below.");
    }
  }

  return <section className="practice-lab" aria-labelledby="practice-title">
    <header><h2 id="practice-title">On-Device Drill Timer + Practice Lab</h2>
      <p>Time your own practice and compare with {referenceHeading}. Results stay in this tab and are never shared with scouts.</p></header>
    <div className="practice-grid">
      <div className="practice-panel">
        <div className="practice-settings">
          <label>Drill<select value={drill} disabled={!ready || !!run} onChange={(event) => { reset(); setDrill(event.target.value as Drill); }}>
            {Object.entries(drillLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
          <label>Comparison age bracket<select value={band} disabled={!ready || !!run} onChange={(event) => { reset(); setBand(event.target.value as AgeBand); }}>
            {bands.map((value) => <option key={value}>{value}</option>)}</select></label>
        </div>
        <output className="practice-clock" role="timer" aria-label="Drill timer" aria-live="off">{formatMilliseconds(wall ? Math.max(0, wallPassDuration - elapsed) : elapsed)}</output>
        {wall && <div className="practice-counter"><output aria-label="Pass count" aria-live="off">{count}</output>
          <button className="button button-primary" type="button" disabled={!run} onClick={() => changeCount(1)}>+1 <span>Count pass</span></button>
          <button className="button button-persona" type="button" disabled={!run || count === 0} onClick={() => changeCount(-1)}>−1 Undo</button></div>}
        <div className="practice-actions">
          <button className="button button-primary" type="button" disabled={!ready || (wall && !!run)} onClick={manualToggle}>{run && !wall ? "Stop drill timer" : "Start drill timer"}</button>
          {!wall && <button className="button button-persona" type="button" disabled={!run} onClick={lap}>Lap</button>}
          <button className="button button-persona" type="button" disabled={!ready} onClick={reset}>Reset</button>
        </div>
        <p>{wall ? "Count clean wall passes in 30 seconds. Tap +1 after each pass; undo mistakes with −1." : "Set out a measured course, then start and stop the stopwatch. Use Lap to mark a split."}</p>
        <p className="practice-note">{referenceHeading} · Choose a comparison bracket, without providing your age or date of birth.</p>
        <p className="practice-note">{wall ? "Space starts; Space or Enter counts while running." : "Space starts or stops when focus is outside controls."}</p>
        {splits.length > 0 && <ol className="practice-splits" aria-label="Lap splits">{splits.map((split, index) => <li key={index}>Lap {index + 1}: {formatMilliseconds(split)} total · {formatMilliseconds(split - (splits[index - 1] ?? 0))} split</li>)}</ol>}
        <p className="practice-announcement" role="status" aria-live="polite">{announcement}</p>
        {live && <div className="practice-gate">
          <h3>Motion gate</h3><p>Experimental on-device motion gate · Adult self-practice · No video or frames leave this browser.</p>
          <label className="capture-check"><input type="checkbox" checked={gateEnabled} disabled={!cameraLive || !!run}
            onChange={(event) => { setGateEnabled(event.target.checked); updateGate(null); }} /> Motion-Gate Auto-Trigger</label>
          <label>Motion threshold<select value={threshold} disabled={!gateEnabled || !!gate || wall || !!run}
            onChange={(event) => setThreshold(event.target.value as keyof typeof motionThresholds)}>{Object.keys(motionThresholds).map((value) => <option key={value}>{value}</option>)}</select></label>
          {wall ? <p>Live activity only for wall passes. Count each pass manually.</p> : <>
            <p>Cross the motion gate once to start, then let activity drop before crossing again after the cooldown to stop. Keep the camera stationary.</p>
            <button type="button" className="button button-persona" disabled={!gateEnabled || !cameraLive || !!run || !!gate}
              onClick={() => { setGateTime(3); updateGate(armMotionGate(performance.now())); }}>Arm motion gate</button>
            {gate && <button type="button" className="button button-persona" onClick={reset}>Cancel gate</button>}
            <p role="status" aria-live="polite">{gate?.phase === "arming" ? `Arming in ${gateTime}` : gate?.phase === "ready" ? "Armed. Wait for low activity, then cross the gate." : gate?.phase === "running" ? "Timing. Wait for low activity and the one-second cooldown, then cross again." : ""}</p>
          </>}
        </div>}
      </div>
      {live && <CameraPreview expiresAt={expiresAt} onActivity={onActivity} onLiveChange={onLiveChange} />}
    </div>
    <section className="practice-panel practice-log" aria-labelledby="practice-log-title"><div className="practice-log-heading"><h3 id="practice-log-title">Session Log</h3>
      <div className="practice-actions"><button className="button button-persona" type="button" disabled={!entries.length} onClick={() => void copySummary()}>Copy summary</button>
        <button className="button button-persona" type="button" disabled={!entries.length} onClick={() => { onClear(); setCopyStatus("Log cleared."); setShowSummary(false); }}>Clear log</button></div></div>
      {entries.length === 0 ? <p>No completed practice attempts yet.</p> : <><p>{referenceHeading}</p><ol className="practice-log-list">{entries.map((entry, index) => <li key={index}>
        <div><strong>{drillLabels[entry.drill]}</strong><p>{measurementLabel(entry)} · {entry.band} comparison</p>
          <p>{selfTimedLabel}</p>{entry.splits.length > 0 && <p>Splits: {entry.splits.join(", ")} ms</p>}</div><strong className="practice-rank">P{entry.rank}</strong></li>)}</ol></>}
      <p role="status">{copyStatus}</p>{showSummary && <label>Plain-text summary<textarea readOnly value={practiceSummary(entries)} rows={4} /></label>}
    </section>
  </section>;
}
