"use client";

import { useState, useSyncExternalStore } from "react";
import { personas, personaDetails, type DemoSession, type Persona } from "@/contracts/demo";
import { setContext } from "@/features/offline";

const subscribeToHydration = () => () => {};

function useDemoActions(initialSession: DemoSession | null) {
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [session, setSession] = useState(initialSession);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function send(path: string, body: object) {
    const headers = new Headers({ "content-type": "application/json" });
    if (session) headers.set("x-csrf-token", session.csrfToken);
    const response = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
    if (response.ok) return;
    if (response.status === 401) setSession(null);
    switch (response.status) {
      case 401: throw new Error("This session ended. Start a new workspace.");
      case 409: throw new Error("A workspace is already active. Reload this page to reopen it.");
      case 429: throw new Error("The demo is at its launch limit. You can still browse the example passport.");
      default: throw new Error("The workspace is temporarily unavailable. The example passport is still available.");
    }
  }

  async function launch() {
    await send("/api/v1/demo/session", {});
    await reloadWorkspace();
  }

  async function select(persona: Persona) {
    await send("/api/v1/demo/persona", { persona });
    await reloadWorkspace();
  }

  async function close() {
    await send("/api/auth/sign-out", {});
    await reloadWorkspace();
  }

  async function reloadWorkspace() {
    await setContext(null).catch(() => {});
    // Discard RSC payloads and prefetched data from the previous persona.
    window.location.replace("/demo");
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error && error.constructor === Error
        ? error.message : "Connection unavailable. You can still browse the example passport.");
      setBusy(false);
    }
  }

  return { hydrated, session, busy, message, select, close, launch, run };
}

export function MatchdayControls({ initialSession }: { initialSession: DemoSession }) {
  const { hydrated, session, busy, message, select, close, run } = useDemoActions(initialSession);
  return <details className="matchday-switch">
    <summary>Switch or sign out</summary>
    <div>
      {personas.filter((persona) => persona !== session?.persona).map((persona) => (
        <button key={persona} type="button" className="text-button" disabled={!hydrated || busy}
          onClick={() => void run(() => select(persona))}>Switch to {personaDetails[persona].label}</button>
      ))}
      <button type="button" className="text-button" disabled={!hydrated || busy} onClick={() => void run(close)}>End this session</button>
      <p role="status">{message}</p>
    </div>
  </details>;
}

export function DemoLauncher({ initialSession }: { initialSession: DemoSession | null }) {
  const { hydrated, session, busy, message, select, close, launch, run } = useDemoActions(initialSession);
  return (
    <section className="launcher" aria-label="Demo workspace" aria-busy={busy}>
      {!session ? (
        <button type="button" className="button button-primary" disabled={!hydrated || busy} onClick={() => void run(launch)}>
          {busy ? "Opening workspace…" : "Start demo workspace"}
        </button>
      ) : (
        <>
          <h2>Playing as {personaDetails[session.persona].label}</h2>
          <p>{personaDetails[session.persona].description} The workspace expires 24 hours after launch.</p>
          <div className="persona-list" role="group" aria-label="Demo personas">
            {personas.map((persona) => (
              <button type="button" key={persona} className="button button-persona"
                aria-pressed={session.persona === persona} disabled={!hydrated || busy || session.persona === persona}
                onClick={() => void run(() => select(persona))}>
                {personaDetails[persona].label}
              </button>
            ))}
          </div>
          <button type="button" className="text-button" disabled={!hydrated || busy} onClick={() => void run(close)}>Sign out of demo</button>
        </>
      )}
      <p className="launcher-status" role="status">{message}</p>
    </section>
  );
}
