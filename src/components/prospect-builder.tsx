"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { fictionalInitials, type ProspectCommand } from "@/contracts/prospect";
import { bands, positions } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";
import { PlayerCard } from "./player-card";

const initial: ProspectCommand = { initials: "V.K.", bracket: "U-15", position: "MID", hub: "imphal" };

export function ProspectBuilder({ csrfToken, count }: { csrfToken: string; count: number }) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const router = useRouter();
  const hub = hubs.find((item) => item.code === draft.hub) ?? hubs[0];

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/v1/demo/prospects", {
        method: "POST",
        headers: { "content-type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify(draft),
      });
      if (!response.ok) {
        setMessage(response.status === 409 ? "This workspace already has three custom players."
          : response.status === 429 ? "The creation limit was reached. Try again later."
          : "The card could not be saved. Reopen your guardian session or try again.");
        return;
      }
      const { data } = await response.json();
      setSavedId(data.id);
      setMessage("Synthetic player saved.");
      router.refresh();
    } catch {
      setMessage("Connection unavailable. Try again when connected.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="builder-grid">
    <form className="workflow-form dugout" onSubmit={save} aria-label="Synthetic player card builder">
      <label>Fictional initials<select value={draft.initials} onChange={(e) => setDraft({ ...draft, initials: e.target.value as ProspectCommand["initials"] })}>
        {fictionalInitials.map((initials) => <option key={initials}>{initials}</option>)}</select></label>
      <label>Age bracket<select value={draft.bracket} onChange={(e) => setDraft({ ...draft, bracket: e.target.value as ProspectCommand["bracket"] })}>
        {bands.map((band) => <option key={band}>{band}</option>)}</select></label>
      <label>Position<select value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value as ProspectCommand["position"] })}>
        {positions.map((position) => <option key={position}>{position}</option>)}</select></label>
      <label>District hub<select value={draft.hub} onChange={(e) => setDraft({ ...draft, hub: e.target.value as ProspectCommand["hub"] })}>
        {hubs.map(({ code, district, name }) => <option value={code} key={code}>{district}, {name}</option>)}</select></label>
      <button className="button button-primary" disabled={busy || count >= 3}>Save synthetic player</button>
      {count >= 3 && <p>All three custom player slots are in use.</p>}
      <p role="status">{message}</p>
      {savedId && <Link href={"/passports/" + savedId}>Open new player passport</Link>}
    </form>
    <PlayerCard initials={draft.initials} bracket={draft.bracket} position={draft.position} hub={hub.city + ", " + hub.name} />
  </div>;
}
