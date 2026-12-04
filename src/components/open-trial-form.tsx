"use client";

import type { FormEvent } from "react";
import { trialFormats, trialFormatNames } from "@/contracts/open-trials";
import { bands, positions } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";
import { useMutation } from "./workflow-forms";

export function OpenTrialForm({ csrfToken }: { csrfToken: string }) {
  const { send, busy, message } = useMutation("/api/v1/trials", "POST", csrfToken, "District trial posted.",
    { 422: "Choose a date and time in the next 90 days." });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const startsAt = new Date(`${values.get("startsAt")}+05:30`);
    if (!Number.isFinite(+startsAt)) return;
    void send({
      hub: values.get("hub"), bracket: values.get("bracket"), position: values.get("position"),
      format: values.get("format"), startsAt: startsAt.toISOString(),
    });
  }
  return <details className="workflow-details">
    <summary>Post an open trial</summary>
    <form className="workflow-form" method="post" aria-label="Post an open trial" onSubmit={submit}>
      <label>District hub<select name="hub">{hubs.map(({ code, city, name }) =>
        <option value={code} key={code}>{city}, {name}</option>)}</select></label>
      <label>Trial format<select name="format">{trialFormats.map((format) =>
        <option value={format} key={format}>{trialFormatNames[format]}</option>)}</select></label>
      <label>Age bracket<select name="bracket">{bands.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Position<select name="position">{positions.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Start time (IST)<input type="datetime-local" name="startsAt" required /></label>
      <button className="button button-primary" type="submit" disabled={busy}>Publish trial</button>
      <p role="status">{message}</p>
    </form>
  </details>;
}
