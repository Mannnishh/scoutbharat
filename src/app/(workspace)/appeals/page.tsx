import { randomUUID } from "node:crypto";
import Link from "next/link";
import { headers } from "next/headers";
import { WorkflowButton } from "@/components/workflow-forms";
import { drillLabels } from "@/domain/benchmarks";
import { resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import { appealOptions, listAppeals } from "@/server/data/appeals";
import { consumeLimit } from "@/server/data/rate-limit";

export default async function AppealsPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const actor = await resolveWorkspaceIdentity(await headers());
  if (actor?.role !== "player_guardian") return <div className="shell workflow-layout">
    <h1>Appeals</h1><p>Open a guardian workspace with a <Link href="/demo">Guest Pass</Link>.</p></div>;
  await consumeLimit(`appeal:read:${actor.userId}`, 60, 60_000);
  const { cursor } = await searchParams;
  const [page, options] = await Promise.all([
    listAppeals(actor, { cursor: typeof cursor === "string" && cursor.length <= 256 ? cursor : undefined }, randomUUID())
      .catch((error: unknown) => {
        if (error instanceof Error && error.message === "invalid_cursor") return listAppeals(actor, {}, randomUUID());
        throw error;
      }),
    appealOptions(actor),
  ]);
  return <div className="shell workflow-layout">
    <header className="workflow-heading"><p className="section-tag">Evidence review</p><h1>Appeals</h1><p>Ask an independent reviewer to check disputed synthetic evidence.</p></header>
    <div className="radar-layout appeal-layout">
      <section aria-labelledby="eligible-evidence"><h2 id="eligible-evidence">Evidence eligible for appeal</h2>
        {options.benchmarks.length + options.attested.length === 0 && <p>There are no flagged results or disputed endorsements.</p>}
        <ul className="workflow-list match-timeline">{options.benchmarks.map((target) => <li key={target.id}>
          <h3>{target.initials} · {drillLabels[target.drill]}</h3>
          <WorkflowButton path="/api/v1/appeals" method="POST" csrfToken={actor.csrfToken}
            body={{ profileId: target.profileId, benchmarkId: target.id, reason: "capture_quality" }}
            label={`Open ${drillLabels[target.drill]} appeal`} success="Appeal opened." />
        </li>)}{options.attested.map((target) => <li key={target.id}>
          <h3>{target.initials} · {target.pathway} endorsement</h3>
          <WorkflowButton path="/api/v1/appeals" method="POST" csrfToken={actor.csrfToken}
            body={{ profileId: target.profileId, endorsementId: target.id, reason: "endorsement_error" }}
            label="Open endorsement appeal" success="Appeal opened." />
        </li>)}</ul>
      </section>
      <section aria-labelledby="appeal-history"><h2 id="appeal-history">Appeal history</h2>
        {!page.data.length && <p>No appeals yet.</p>}
        <ul className="workflow-list match-timeline">{page.data.map((item) => <li key={item.id}>
          <div className="row-heading"><h3>{item.initials} · {item.reason.replaceAll("_"," ")}</h3>
            <span className="workflow-status">{item.status.replaceAll("_"," ")}</span></div>
          {item.resolution && <p>{item.resolution.replaceAll("_"," ")}</p>}
          {item.status === "open" && <WorkflowButton path={`/api/v1/appeals/${item.id}`} csrfToken={actor.csrfToken}
            body={{ action: "withdraw" }} label="Withdraw appeal" success="Appeal withdrawn." />}
        </li>)}</ul>
        {page.nextCursor && <Link href={`/appeals?cursor=${encodeURIComponent(page.nextCursor)}`}>Next appeals</Link>}
      </section>
    </div>
  </div>;
}
