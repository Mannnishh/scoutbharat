"use client";

import { useEffect, useRef, useState } from "react";
import { gestureLabels, type BenchmarkCommand, type GestureCode } from "@/contracts/benchmarks";
import { drillLabels, protocolVersion, referenceHeading, type Drill } from "@/domain/benchmarks";
import { ballScaleErrorBp, gravityFit } from "@/domain/trust";
import { contextRevision, prepareOfflineShell, queueCapture, setContext, syncOutbox } from "@/features/offline";
import { fixtureQuality, localGestures, measurements } from "../../public/offline/fixtures.js";

type Context = Parameters<typeof queueCapture>[0];
type Challenge = { id: string; nonce: string; gestures: GestureCode[]; expiresAt: string };
type Prompt = { labels: string[]; challenge?: Challenge };

export function CaptureSimulator({ context, csrfToken }: { context: Context; csrfToken: string }) {
  const [drill, setDrill] = useState<Drill>("sprint20");
  const [ready, setReady] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [anomaly, setAnomaly] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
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
        await prepareOfflineShell();
        if (active) setOfflineReady(true);
      } catch {
        // Connected capture can continue without local storage.
      }
    }
    async function sync() {
      if (syncLock.current || !navigator.onLine) return;
      syncLock.current = true;
      try {
        const result = await syncOutbox();
        if (!active) return;
        if (result.synced) setMessage("Synced. Offline attempts keep their offline_queued confidence.");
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
  }, [account, profileId, consentVersion, expiresAt, csrfToken]);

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
      switch (result.status) {
        case "synced": setMessage("Synced. Offline attempts keep their offline_queued confidence."); break;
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
      setMessage(result.tier === "flagged_retest" ? "flagged_retest · Scale check needs a retest."
        : "review_ready · Synthetic attempt saved.");
    } else {
      await queueCapture(context, { ...fields, captureMode: "offline" });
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
    <section className="capture-panel" aria-labelledby="capture-setup">
      <h2 id="capture-setup">Set up the drill</h2>
      <p>Mark the course, clear the running area, and keep both ends in view. This demo simulates measurements and uses no camera.</p>
      <label className="capture-check"><input type="checkbox" checked={ready} disabled={busy}
        onChange={(event) => { setReady(event.target.checked); setPrompt(null); setAttempt(null); }} /> Course marked and clear</label>
      <label htmlFor="drill-choice">Drill</label>
      <select id="drill-choice" value={drill} disabled={busy}
        onChange={(event) => { setDrill(event.target.value as Drill); setPrompt(null); setAttempt(null); }}>
        {Object.entries(drillLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
      </select>
      <button type="button" className="button button-primary" disabled={!ready || busy}
        onClick={() => { setAttempt(null); void run(preparePrompt); }}>Show liveness gestures</button>
      {prompt && <div className="capture-gestures">
        <h3>Gesture sequence</h3>
        <ol>{prompt.labels.map((label) => <li key={label}>{label}</li>)}</ol>
        <label className="capture-check"><input type="checkbox" checked={anomaly} disabled={busy || attempt !== null}
          onChange={(event) => setAnomaly(event.target.checked)} /> Simulate a scale anomaly</label>
        <button type="button" className="button button-persona" disabled={busy} onClick={() => void run(save)}>Save synthetic attempt</button>
      </div>}
      <p className="launcher-status" aria-live="polite">{message}</p>
      <p>{offlineReady ? "Offline capture ready on this device." : "Preparing offline capture where supported."}</p>
      {offlineReady && <button type="button" className="text-button" disabled={busy}
        onClick={() => void run(syncNow)}>Sync now</button>}
      <h3>{referenceHeading}</h3>
    </section>
  );
}
