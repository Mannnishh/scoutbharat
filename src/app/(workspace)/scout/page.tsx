import { randomUUID } from "node:crypto";
import Form from "next/form";
import Link from "next/link";
import { headers } from "next/headers";
import { hubs, scoutQuery } from "@/contracts/workflows";
import { bands, positions } from "@/db/schema/constants";
import { drillLabels, referenceHeading } from "@/domain/benchmarks";
import { InviteForm } from "@/components/workflow-forms";
import { resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import { findProspects } from "@/server/data/scout";
import { consumeLimit } from "@/server/data/rate-limit";

export default async function ScoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await resolveWorkspaceIdentity(await headers());
  if (actor?.role !== "verified_scout") return <div className="shell capture-layout"><h1>Scout Radar</h1>
    <p>Open the verified scout persona in the <Link href="/demo">contest demo</Link>.</p></div>;
  const raw = Object.fromEntries(Object.entries(await searchParams).filter(([, value]) => value !== "" && value !== undefined));
  const parsed = scoutQuery.safeParse(raw);
  const filters = parsed.success ? parsed.data : {};
  await consumeLimit(`scout:read:${actor.userId}`, 60, 60_000);
  const page = await findProspects(actor, filters, randomUUID()).catch((error: unknown) => {
    if (error instanceof Error && error.message === "invalid_cursor") return findProspects(actor, { ...filters, cursor: undefined }, randomUUID());
    throw error;
  });
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (key !== "cursor" && value !== undefined) next.set(key, String(value));
  if (page.nextCursor) next.set("cursor", page.nextCursor);
  return <div className="shell workflow-layout">
    <header className="workflow-heading"><p>District prospects</p><h1>Scout Radar</h1>
      <p>Review consented synthetic evidence, then send a trial invite to the guardian.</p></header>
    <div className="radar-layout">
      <Form key={JSON.stringify({ ...filters, cursor: undefined })} action="/scout" className="workflow-form radar-filters" aria-label="Scout filters">
        <label>Age bracket<select name="band" defaultValue={filters.band ?? ""}><option value="">All brackets</option>{bands.map((band) =>
          <option key={band}>{band}</option>)}</select></label>
        <label>Position<select name="position" defaultValue={filters.position ?? ""}><option value="">All positions</option>{positions.map((position) =>
          <option key={position}>{position}</option>)}</select></label>
        <label>State<select name="state" defaultValue={filters.state ?? ""}><option value="">All states</option>{hubs.map((hub) =>
          <option value={hub.state} key={hub.state}>{hub.name}</option>)}</select></label>
        <label>District<select name="district" defaultValue={filters.district ?? ""}><option value="">All districts</option>{hubs.map((hub) =>
          <option key={hub.district}>{hub.district}</option>)}</select></label>
        <label>Drill<select name="drill" defaultValue={filters.drill ?? ""}><option value="">All drills</option>{Object.entries(drillLabels).map(([code, name]) =>
          <option key={code} value={code}>{name}</option>)}</select></label>
        <label>Percentile floor<input type="number" name="percentile" min="0" max="100" step="1" defaultValue={filters.percentile} /></label>
        <label className="capture-check"><input type="checkbox" name="lowerConfidence" value="yes"
          defaultChecked={filters.lowerConfidence === "yes"} /> Include lower-confidence evidence</label>
        <button className="button button-primary" type="submit">Apply filters</button>
        <Link href="/scout">Reset filters</Link>
      </Form>
      <section aria-label="Scout results">
        <h2>{referenceHeading}</h2>
        {!parsed.success && <p role="status">One or more filters were invalid. Showing the default set.</p>}
        {!page.data.length && <p>No matching prospects. Try clearing a filter or include lower-confidence evidence.</p>}
        <ul className="workflow-list">{page.data.map((player) => <li key={player.id}>
          <div className="row-heading"><h3>{player.initials} <span>{player.band} · {player.position}</span></h3>
            <span>{hubs.find((hub) => hub.state === player.state)?.name ?? player.state}, {player.district}</span></div>
          <dl className="score-strip">{player.scores.map((score) => <div key={score.drill}>
            <dt>{drillLabels[score.drill as keyof typeof drillLabels]}</dt><dd>P{Math.round(score.percentile)} <small>{score.tier}</small></dd>
          </div>)}</dl>
          <div className="workflow-links"><Link href={`/passports/${player.id}`}>Open passport</Link>
            <Link href={`/dossiers/${player.id}/print`}>Open dossier</Link></div>
          <InviteForm profileId={player.id} csrfToken={actor.csrfToken} />
        </li>)}</ul>
        {page.nextCursor && <Link className="button button-persona" href={`/scout?${next}`}>Next prospects</Link>}
      </section>
    </div>
  </div>;
}
