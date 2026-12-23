import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { OpenTrialForm } from "@/components/open-trial-form";
import { WorkflowButton } from "@/components/workflow-forms";
import { trialFilters, trialFormatNames } from "@/contracts/open-trials";
import { bands, positions } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";
import { canPostTrial, listOpenTrials, resolveTrialActor, trialApplicant } from "@/server/data/open-trials";

export const metadata: Metadata = { title: "Open district trials" };
const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const states = new Map(hubs.map(({ state, name }) => [state, name]));

export default async function TrialsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = Object.fromEntries(Object.entries(await searchParams).filter(([, value]) => value !== ""));
  const result = trialFilters.safeParse(query);
  const actor = await resolveTrialActor(await headers());
  const [trials, applicant] = await Promise.all([
    result.success ? listOpenTrials(actor, result.data) : [],
    trialApplicant(actor, true),
  ]);
  const filters = result.data;
  return <div className="shell workflow-layout">
    <header className="workflow-heading">
      <h1>Open district trials</h1>
      <p>Find a grassroots football trial by state, age bracket and position. Sample listings show how applications work.</p>
    </header>
    <div className="radar-layout scout-layout">
      <form method="get" action="/trials" className="workflow-form" aria-label="Filter district trials">
        <label>State<select name="state" defaultValue={filters?.state ?? ""}><option value="">All states</option>
          {[...states].map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
        <label>Age bracket<select name="bracket" defaultValue={filters?.bracket ?? ""}><option value="">All brackets</option>
          {bands.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>Position<select name="position" defaultValue={filters?.position ?? ""}><option value="">All positions</option>
          {positions.map((value) => <option key={value}>{value}</option>)}</select></label>
        <button className="button button-persona" type="submit">Filter trials</button>
      </form>
      <section aria-label="Upcoming district trials">
        {actor && canPostTrial(actor) && <OpenTrialForm csrfToken={actor.csrfToken} />}
        {!actor && <aside className="practice-callout"><p>Sign in or get a Guest Pass to apply with a player profile.</p>
          <div className="workflow-links"><Link className="button button-primary" href="/demo">Guest Pass</Link>
            <Link className="button button-persona" href="/join">Sign in</Link></div></aside>}
        {actor?.role === "player_guardian" && !applicant?.hasConsent && <p>Active guardian consent is required to apply.</p>}
        {!result.success ? <p>Choose a valid state, age bracket and position.</p>
          : trials.length === 0 && <p>No upcoming trials match these filters.</p>}
        <ul className="workflow-list match-timeline">
          {trials.map((trial) => {
            const hub = hubs.find(({ code }) => code === trial.hub);
            const eligible = applicant?.hasConsent && applicant.bracket === trial.bracket && applicant.position === trial.position;
            return <li key={trial.id}>
              <div className="trial-heading"><h2>{hub?.city} {trialFormatNames[trial.format]}</h2>{trial.sample && <span className="sample-listing">Sample listing</span>}</div>
              <p>{hub?.name} · {trial.bracket} · {trial.position}</p>
              <p><time dateTime={new Date(trial.startsAt).toISOString()}>{dateFormat.format(trial.startsAt)} IST</time></p>
              {actor && eligible && (applicant.applied.has(trial.id) ? <p>Application saved.</p>
                : <WorkflowButton path={`/api/v1/trials/${trial.id}/apply`} method="POST"
                  csrfToken={actor.csrfToken} body={{}} label="Apply for trial" success="Application saved." />)}
            </li>;
          })}
        </ul>
      </section>
    </div>
  </div>;
}
