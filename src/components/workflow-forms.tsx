"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { venues } from "@/contracts/workflows";
import { useHydrated } from "./use-hydrated";

type Send = (body: object) => Promise<void>;

export function useMutation(path: string, method: "POST" | "PATCH", csrfToken: string, success: string, overrides?: Record<number, string>) {
  const hydrated = useHydrated();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const send: Send = async (body) => {
    if (!hydrated || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(path, { method, headers: {
        "content-type": "application/json", "x-csrf-token": csrfToken,
      }, body: JSON.stringify(body) });
      if (!response.ok) {
        const messages: Record<number, string> = {
          401: "Your session ended. Sign in again or open a Guest Pass.",
          403: "Your current permissions do not allow this action.",
          404: "This record is no longer available.",
          409: "This action conflicts with the current state. Refresh to see the latest.",
          422: "Choose a future slot within 30 days.",
          429: "The action limit was reached. Try again later.",
        };
        setMessage(overrides?.[response.status] ?? messages[response.status] ?? "The action could not be saved. Try again shortly.");
        return;
      }
      setMessage(success);
      router.refresh();
    } catch {
      setMessage("Connection unavailable. Try again when connected.");
    } finally {
      setBusy(false);
    }
  };
  return { send, busy: !hydrated || busy, message };
}

export function InviteForm({ profileId, csrfToken }: { profileId: string; csrfToken: string }) {
  const { send, busy, message } = useMutation("/api/v1/trial-invites", "POST", csrfToken, "Trial invite sent.");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const slot = new Date(String(form.get("slot")));
    if (Number.isFinite(+slot)) void send({ profileId, venueCode: form.get("venue"), slotAt: slot.toISOString() });
  }
  return <details className="workflow-details">
    <summary>Send trial invite</summary>
    <form onSubmit={submit} className="workflow-form" aria-label="Trial invite">
      <label>Venue<select name="venue">{Object.entries(venues).map(([code, label]) =>
        <option key={code} value={code}>{label}</option>)}</select></label>
      <label>Trial date and time<input name="slot" type="datetime-local" required /></label>
      <button className="button button-primary" type="submit" disabled={busy}>Send invite</button>
      <p role="status">{message}</p>
    </form>
  </details>;
}

export function WorkflowButton({ path, method = "PATCH", body, csrfToken, label, success }: {
  path: string; method?: "POST" | "PATCH"; body: object; csrfToken: string; label: string; success: string;
}) {
  const { send, busy, message } = useMutation(path, method, csrfToken, success);
  return <div><button type="button" className="button button-persona" disabled={busy}
    onClick={() => void send(body)}>{label}</button><p role="status">{message}</p></div>;
}

export function CompleteInvite({ id, csrfToken }: { id: string; csrfToken: string }) {
  const { send, busy, message } = useMutation(`/api/v1/trial-invites/${id}`, "PATCH", csrfToken, "Trial outcome recorded.");
  return <form className="workflow-form" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send({ action: "complete", outcome: form.get("outcome"), discrepancy: form.get("signal") || undefined });
  }}>
    <label>Outcome<select name="outcome"><option value="attended">Attended</option><option value="no_show">No show</option>
      <option value="rescheduled">Rescheduled</option></select></label>
    <label>Discrepancy signal<select name="signal"><option value="">No signal</option><option value="identity_mismatch">Identity mismatch</option>
      <option value="evidence_mismatch">Evidence mismatch</option><option value="eligibility_mismatch">Eligibility mismatch</option></select></label>
    <button className="button button-persona" type="submit" disabled={busy}>Record outcome</button>
    <p role="status">{message}</p>
  </form>;
}

export function PrintDossierButton() {
  return <button type="button" className="button button-persona no-print" onClick={() => window.print()}>Print dossier</button>;
}
