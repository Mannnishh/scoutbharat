"use client";

import { useState, type FormEvent } from "react";
import { bands, positions } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";
import { setContext } from "@/features/offline";
import { useHydrated } from "./use-hydrated";

async function reloadAccount() {
  await setContext(null).catch(() => undefined);
  window.location.replace("/join");
}

export function MemberForm() {
  const hydrated = useHydrated();
  const [signUp, setSignUp] = useState(false);
  const [role, setRole] = useState("player_guardian");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const body: Record<string, unknown> = { email: String(fields.get("email")).trim(), password: fields.get("password") };
    if (signUp) {
      Object.assign(body, { role, displayName: fields.get("displayName"), hub: fields.get("hub"), adult: fields.has("adult") });
      if (role === "player_guardian") {
        Object.assign(body, { bracket: fields.get("bracket"), position: fields.get("position"), guardianConsent: fields.has("guardianConsent") });
      } else {
        body.organization = fields.get("organization");
      }
    }
    setBusy(true);
    setMessage("");
    try {
      const form = await fetch("/api/v1/account/form", { cache: "no-store" });
      if (form.status === 429) {
        setMessage("Too many attempts. Try again later.");
        return;
      }
      if (!form.ok) throw new Error("Account form unavailable");
      const { data } = await form.json();
      const response = await fetch(signUp ? "/api/v1/account/sign-up" : "/api/v1/account/sign-in", {
        method: "POST", headers: { "content-type": "application/json", "x-csrf-token": data.csrfToken },
        body: JSON.stringify(body),
      });
      if (response.ok) {
        await reloadAccount();
        return;
      }
      const messages: Record<number, string> = {
        400: "Check the fields and confirm the requested permissions.",
        401: "Email or password is incorrect.",
        409: "The account could not be created or a session is already open. Try signing in or reload this page.",
        429: "Too many attempts. Try again later.",
      };
      setMessage(messages[response.status] ?? "Account access is temporarily unavailable.");
    } catch {
      setMessage("Account access is temporarily unavailable.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="persona-list" role="group" aria-label="Account access">
      <button className="button button-persona" type="button" aria-pressed={!signUp} disabled={!hydrated || busy}
        onClick={() => { setSignUp(false); setMessage(""); }}>Sign in</button>
      <button className="button button-persona" type="button" aria-pressed={signUp} disabled={!hydrated || busy}
        onClick={() => { setSignUp(true); setMessage(""); }}>Sign up</button>
    </div>
    <form className="workflow-form" method="post" aria-label={signUp ? "Create an account" : "Sign in to your account"} onSubmit={(event) => void submit(event)}>
      <label>Adult email<input type="email" name="email" autoComplete="username" required maxLength={254} /></label>
      <label>Password<input type="password" name="password" autoComplete={signUp ? "new-password" : "current-password"}
        required minLength={12} maxLength={128} /></label>
      {signUp && <>
        <label>Account role<select value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="player_guardian">Player / Guardian</option>
          <option value="coach_teacher">Coach / PT Teacher</option>
          <option value="academy_scout">Academy Scout</option>
        </select></label>
        <label>{role === "player_guardian" ? "Fictional player name or initials" : "Display name"}
          <input name="displayName" required minLength={2} maxLength={40} />
        </label>
        <label>District hub<select name="hub">{hubs.map((hub) =>
          <option value={hub.code} key={hub.code}>{hub.city}, {hub.name}</option>)}</select></label>
        {role === "player_guardian" ? <>
          <label>Age bracket<select name="bracket" defaultValue="U-15">{bands.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Position<select name="position" defaultValue="MID">{positions.map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="capture-check"><input type="checkbox" name="guardianConsent" required /> I give guardian consent to create this fictional profile and use it to apply to trials.</label>
        </> : <label>School, club or academy<input name="organization" required minLength={2} maxLength={80} /></label>}
        <label className="capture-check"><input type="checkbox" name="adult" required /> I am 18 or older.</label>
        <p>Use an adult email and at least 12 characters for your password. Player profiles use fictional details only.</p>
      </>}
      <button className="button button-primary" type="submit" disabled={!hydrated || busy}>{signUp ? "Create account" : "Sign in to ScoutBharat"}</button>
      <p role="status">{message}</p>
    </form>
  </>;
}

export function MemberSignOut({ csrfToken }: { csrfToken: string }) {
  const hydrated = useHydrated();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function signOut() {
    setBusy(true);
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST", headers: { "content-type": "application/json", "x-csrf-token": csrfToken }, body: "{}",
      });
      if (!response.ok && response.status !== 401) throw new Error("Sign-out unavailable");
      await reloadAccount();
    } catch {
      setMessage("Sign-out could not be confirmed. Try again.");
      setBusy(false);
    }
  }
  return <div><button className="button button-persona" type="button" disabled={!hydrated || busy} onClick={() => void signOut()}>Sign out</button>
    <p role="status">{message}</p></div>;
}
