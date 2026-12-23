"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { personas, personaDetails, type DemoSession, type Persona } from "@/contracts/demo";
import { setContext } from "@/features/offline";
import { useHydrated } from "./use-hydrated";

const guestNames = { guardian: "Guest Player", teacher: "Guest Coach", scout: "Guest Scout" } as const;

function useDemoActions(initialSession: DemoSession | null) {
  const hydrated = useHydrated();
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

  async function launch(persona: Persona) {
    await send("/api/v1/demo/session", { persona });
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

export function MatchdayControls({ initialSession, children }: { initialSession: DemoSession; children: ReactNode }) {
  const { hydrated, session, busy, message, select, close, run } = useDemoActions(initialSession);
  return <details className="matchday-switch">
    <summary><strong>{personaDetails[initialSession.persona].label}</strong><span>Switch or sign out</span></summary>
    <div>
      {children}
      {personas.filter((persona) => persona !== session?.persona).map((persona) => (
        <button key={persona} type="button" className="text-button" disabled={!hydrated || busy}
          onClick={() => void run(() => select(persona))}>Switch to {personaDetails[persona].label}</button>
      ))}
      <button type="button" className="text-button" disabled={!hydrated || busy} onClick={() => void run(close)}>End this session</button>
      <p role="status">{message}</p>
    </div>
  </details>;
}

export function DemoLauncher({ initialSession, memberActive = false }: { initialSession: DemoSession | null; memberActive?: boolean }) {
  const { hydrated, session, busy, message, select, close, launch, run } = useDemoActions(initialSession);
  return (
    <section className="launcher" aria-label="Guest workspace" aria-busy={busy}>
      {memberActive ? (
        <p><Link className="nav-link" href="/join">Manage your account</Link> before starting a guest workspace.</p>
      ) : !session ? (
        <div className="persona-list" role="group" aria-label="Guest passes">
          {personas.map((persona) => <button type="button" key={persona}
            className={`button ${persona === "guardian" ? "button-primary" : "button-persona"}`}
            disabled={!hydrated || busy} onClick={() => void run(() => launch(persona))}>{guestNames[persona]}</button>)}
        </div>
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
          <button type="button" className="text-button" disabled={!hydrated || busy} onClick={() => void run(close)}>End guest session</button>
        </>
      )}
      <p className="launcher-status" role="status">{message}</p>
    </section>
  );
}
