"use client";

import { useState } from "react";
import Link from "next/link";
import { demoSessionSchema, personas, personaDetails, type DemoSession, type Persona } from "@/contracts/demo";
import { setContext } from "@/features/offline";

export function DemoLauncher({ initialSession }: { initialSession: DemoSession | null }) {
  const [session, setSession] = useState(initialSession);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function send(path: string, body: object) {
    const headers = new Headers({ "content-type": "application/json" });
    if (session) headers.set("x-csrf-token", session.csrfToken);
    const response = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
    if (response.ok) return response;
    if (response.status === 401) setSession(null);
    switch (response.status) {
      case 401: throw new Error("This session ended. Start a new workspace.");
      case 409: throw new Error("A workspace is already active. Reload this page to reopen it.");
      case 429: throw new Error("The demo is at its launch limit. You can still browse the example passport.");
      default: throw new Error("The workspace is temporarily unavailable. The example passport is still available.");
    }
  }

  async function launch() {
    const response = await send("/api/v1/demo/session", {});
    const payload: { data: unknown } = await response.json();
    await setContext(null).catch(() => {});
    setSession(demoSessionSchema.parse(payload.data));
    setMessage("Workspace opened as Guardian.");
  }

  async function select(persona: Persona) {
    const response = await send("/api/v1/demo/persona", { persona });
    const payload: { data: unknown } = await response.json();
    await setContext(null).catch(() => {});
    setSession(demoSessionSchema.parse(payload.data));
    setMessage(`Switched to ${personaDetails[persona].label}.`);
  }

  async function close() {
    await send("/api/auth/sign-out", {});
    await setContext(null).catch(() => {});
    setSession(null);
    setMessage("Workspace signed out.");
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error && error.constructor === Error
        ? error.message : "Connection unavailable. You can still browse the example passport.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="launcher" aria-label="Demo workspace" aria-busy={busy}>
      {!session ? (
        <button type="button" className="button button-primary" disabled={busy} onClick={() => void run(launch)}>
          {busy ? "Opening workspace…" : "Start demo workspace"}
        </button>
      ) : (
        <>
          <h2>Playing as {personaDetails[session.persona].label}</h2>
          <p>{personaDetails[session.persona].description} The workspace expires 24 hours after launch.</p>
          <div className="persona-list" role="group" aria-label="Demo personas">
            {personas.map((persona) => (
              <button type="button" key={persona} className="button button-persona"
                aria-pressed={session.persona === persona} disabled={busy || session.persona === persona}
                onClick={() => void run(() => select(persona))}>
                {personaDetails[persona].label}
              </button>
            ))}
          </div>
          <button type="button" className="text-button" disabled={busy} onClick={() => void run(close)}>Sign out of demo</button>
          {session.persona === "guardian" && <p><Link href="/capture" className="nav-link">Capture a drill</Link></p>}
        </>
      )}
      <p className="launcher-status" role="status">{message}</p>
    </section>
  );
}
