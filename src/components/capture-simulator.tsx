"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { gestureLabels, type BenchmarkCommand, type GestureCode } from "@/contracts/benchmarks";
import { drillLabels, protocolVersion, referenceHeading, type Drill } from "@/domain/benchmarks";
import { ballScaleErrorBp, gravityFit } from "@/domain/trust";
import { contextRevision, prepareOfflineShell, queueCapture, readQueuedDrills, setContext, syncOutbox } from "@/features/offline";
import { fixtureQuality, localGestures, measurements } from "../../public/offline/fixtures.js";
import { BenchmarkRadar } from "./benchmark-radar";
import { PlayerCard, type CardScore } from "./player-card";
import { PhysicsPitch } from "./physics-pitch";

type Context = Parameters<typeof queueCapture>[0];
type Challenge = { id: string; nonce: string; gestures: GestureCode[]; expiresAt: string };
type Prompt = { labels: string[]; challenge?: Challenge };

async function queuedScores(account: string, profileId: string): Promise<CardScore[]> {
  const drills = await readQueuedDrills(account, profileId);
  return drills.map((drill) => ({ drill, percentile: null, tier: "offline_queued" }));
}

function restoreQueuedScores(entries: CardScore[], pending: CardScore[]) {
  return [
    ...entries.filter((score) => score.tier !== "offline_queued" && !pending.some((entry) => entry.drill === score.drill)),
    ...pending,
  ];
}

export function CaptureSimulator({ context, csrfToken, player, scores }: {
  context: Context; csrfToken: string; player: { initials: string; bracket: string; position: string; hub: string };
  scores: CardScore[];
}) {
  const router = useRouter();
  const [drill, setDrill] = useState<Drill>("sprint20");
  const [ready, setReady] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [anomaly, setAnomaly] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [latest, setLatest] = useState<CardScore[]>([]);
  const [queueChecked, setQueueChecked] = useState(false);
  const displayScores = queueChecked
    ? [...scores.filter((score) => !latest.some((entry) => entry.drill === score.drill)), ...latest]
    : latest;
  function rememberScore(score: CardScore) {
    setLatest((entries) => [...entries.filter((entry) => entry.drill !== score.drill), score]);
  }
  const syncLock = useRef(false);
  const { account, profileId, consentVersion, expiresAt } = context;

  useEffect(() => {
    let active = true;
    async function prepare() {
      try {
        const revision = await contextRevision();
        const response = await fetch("/api/auth/get-session", { cache: "no-store" });
        const { data } = await response.json();
        if (!active || data?.workspaceId !== account || data?.persona !== "guardian" || data.csrfToken !== csrfToken) return;
        if (!await setContext({ account, profileId, consentVersion, expiresAt }, revision)) return;
        const pending = await queuedScores(account, profileId);
        if (!active) return;
        setLatest((entries) => restoreQueuedScores(entries, pending));
        setQueueChecked(true);
        await prepareOfflineShell();
        if (active) setOfflineReady(true);
      } catch {
        // Connected capture can continue without local storage.
      } finally {
        if (active) setQueueChecked(true);
      }
    }
    async function sync() {
      if (syncLock.current || !navigator.onLine) return;
      syncLock.current = true;
      try {
        const result = await syncOutbox();
        if (!active) return;
        const pending = await queuedScores(account, profileId);
        if (!active) return;
        setLatest((entries) => result.synced ? pending : restoreQueuedScores(entries, pending));
        if (result.synced) {
          setMessage("Synced. Open the passport for the current result.");
          router.refresh();
        }
        if (result.status === "session_expired") setMessage("Sync paused. Reopen your guardian session.");
        if (result.status === "consent_paused") setMessage("Sync paused. Capture consent changed.");
      } catch {
        // Storage access may be denied in a restricted browser.
      } finally {
        syncLock.current = false;
      }
    }
    void prepare().then(sync);
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    const timer = window.setInterval(() => { if (!document.hidden) void sync(); }, 5000);
    return () => {
      active = false;
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
      window.clearInterval(timer);
    };
  }, [account, profileId, consentVersion, expiresAt, csrfToken, router]);

  async function send(operation: string, body: object, mutationId?: string) {
    const response = await fetch(`/api/v1/players/${profileId}/${operation}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-csrf-token": csrfToken,
        ...(mutationId ? { "idempotency-key": mutationId } : {}) },
      body: JSON.stringify(body),
    });
    if (response.status === 410) throw new Error("The gesture prompt expired. Request new gestures.");
    if (response.status === 401) throw new Error("Your session ended. Reopen your guardian session.");
    if (response.status === 403 || response.status === 409) throw new Error("Capture access changed. Reopen this page.");
    if (response.status === 429) throw new Error("The attempt limit was reached. Try again later.");
    if (!response.ok) throw new Error("The demo service is unavailable. Try again shortly.");
    return (await response.json()).data;
  }

  async function syncNow() {
    if (syncLock.current) return;
    syncLock.current = true;
    try {
      const result = await syncOutbox({ resumeSession: true });
      const pending = await queuedScores(account, profileId);
      setLatest((entries) => result.synced ? pending : restoreQueuedScores(entries, pending));
      if (result.synced) {
        router.refresh();
      }
      switch (result.status) {
        case "synced": setMessage("Synced. Open the passport for the current result."); break;
        case "offline": setMessage("Still offline. Saved attempts stay on this device."); break;
        case "consent_paused": setMessage("Sync paused. Capture consent changed."); break;
        case "session_expired": setMessage("Sync paused. Reopen your guardian session."); break;
        case "retry": setMessage("Sync will retry when this page is active."); break;
        case "idle": setMessage("No attempts are due to sync."); break;
        default: setMessage("No attempts were synced. Reopen capture to check access.");
      }
    } finally {
      syncLock.current = false;
    }
  }

  async function preparePrompt() {
    setPrompt(null);
    if (!navigator.onLine) {
      setPrompt({ labels: localGestures() });
      return;
    }
    const challenge: Challenge = await send("challenges", { drill, protocolVersion });
    setPrompt({ challenge, labels: challenge.gestures.map((code) => gestureLabels[code]) });
  }

  const [attempt, setAttempt] = useState<{ command: BenchmarkCommand; id: string } | null>(null);
  async function save() {
    if (!prompt) return;
    const fit = gravityFit(Array.from({ length: 10 }, (_, index) => {
      const t = index * 0.05;
      return { timeMs: index * 50, heightM: 1.7 + 2 * t - 4.9 * t * t };
    }));
    const qualitySummary = { ...fixtureQuality, ...fit, gestureResult: "pass" as const,
      scaleErrorBp: anomaly ? 1600 : ballScaleErrorBp([22, 22, 22, 22, 22], .01) };
    const fields = { drill, protocolVersion, consentVersion, rawValue: measurements[drill], qualitySummary } as const;
    if (prompt.challenge) {
      if (!navigator.onLine) throw new Error("Connection lost. Show new gestures to save an offline attempt.");
      const pending = attempt ?? { id: crypto.randomUUID(), command: { ...fields, captureMode: "online" as const,
        challengeId: prompt.challenge.id, nonce: prompt.challenge.nonce } };
      setAttempt(pending);
      const result = await send("benchmarks", pending.command, pending.id);
      rememberScore({ drill: result.drill, percentile: result.percentile, tier: result.tier });
      router.refresh();
      setMessage(result.tier === "flagged_retest" ? "flagged_retest · Scale check needs a retest."
        : "review_ready · Synthetic attempt saved.");
    } else {
      await queueCapture(context, { ...fields, captureMode: "offline" });
      rememberScore({ drill, percentile: null, tier: "offline_queued" });
      setMessage("Saved on this device · offline_queued");
    }
    setAttempt(null);
    setPrompt(null);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error && error.constructor === Error ? error.message : "The attempt could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="studio-grid">
    <section className="capture-panel dugout" aria-labelledby="capture-setup">
      <h2 id="capture-setup">Set up the drill</h2>
      <p>Mark the course and clear the running area. Guided simulation uses sample measurements.</p>
      <label className="capture-check"><input type="checkbox" checked={ready} disabled={busy}
        onChange={(event) => { setReady(event.target.checked); setPrompt(null); setAttempt(null); }} /> Course marked and clear</label>
      <fieldset className="drill-picker" disabled={busy}><legend>Drill</legend>
        {(Object.keys(drillLabels) as Drill[]).map((value, index) => <label key={value}>
          <input type="radio" name="drill-choice" checked={value === drill} onChange={() => {
            setDrill(value); setPrompt(null); setAttempt(null);
          }} /><span><span aria-hidden="true">0{index + 1} </span>{drillLabels[value]}</span>
        </label>)}
      </fieldset>
      <button type="button" className="button button-primary" disabled={!ready || busy}
        onClick={() => { setAttempt(null); void run(preparePrompt); }}>Show liveness gestures</button>
      {prompt && <div className="capture-gestures">
        <h3>Gesture sequence</h3>
        <ol className="gesture-cues">{prompt.labels.map((label) => <li key={label}>{label}</li>)}</ol>
        <label className="capture-check"><input type="checkbox" checked={anomaly} disabled={busy || attempt !== null}
          onChange={(event) => setAnomaly(event.target.checked)} /> Simulate a scale anomaly</label>
        <button type="button" className="button button-persona" disabled={busy} onClick={() => void run(save)}>Save synthetic attempt</button>
      </div>}
      <p className="launcher-status" aria-live="polite">{message}</p>
      <p>{offlineReady ? "Offline capture ready on this device." : "Preparing offline capture where supported."}</p>
      {offlineReady && <button type="button" className="text-button" disabled={busy}
        onClick={() => void run(syncNow)}>Sync now</button>}
      <p className="fixture-note">{referenceHeading}</p>
    </section>
    <section className="studio-preview" aria-label="Live drill preview">
      <PhysicsPitch drill={drill} />
      <div className="studio-scoreboard">
        <PlayerCard {...player} scores={displayScores} compact />
        <BenchmarkRadar scores={displayScores} />
      </div>
    </section>
    </div>
  );
}
