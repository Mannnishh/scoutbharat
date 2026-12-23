import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BenchmarkRadar } from "@/components/benchmark-radar";
import { resolveDemoSession, resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import { HttpError } from "@/server/data/http";
import { readPassport } from "@/server/data/players";
import { passportProvenance } from "@/server/data/endorsements";
import { PlayerCard } from "@/components/player-card";
import { WorkflowButton } from "@/components/workflow-forms";
import { hubLabel } from "@/domain/hubs";

export const runtime = "nodejs";

export default async function PassportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const requestHeaders = await headers();
  const actor = await resolveDemoSession(requestHeaders);
  if (!actor) notFound();
  const passport = await readPassport(actor, id).catch((error) => {
    if (error instanceof HttpError && [403, 404].includes(error.status)) notFound();
    throw error;
  });
  const identity = await resolveWorkspaceIdentity(requestHeaders);
  if (!identity || identity.sessionId !== actor.sessionId) notFound();
  const provenance = await passportProvenance(identity, id).catch((error) => {
    if (error instanceof HttpError && [401, 403, 404].includes(error.status)) notFound();
    throw error;
  });
  const benchmark = passport.scores.find((score) => score.tier !== "flagged_retest");
  const endorsementsPath = `/api/v1/players/${id}/endorsements`;
  return (
    <div className="shell capture-layout studio-layout">
      <header className="workflow-heading"><p className="section-tag">Sample Profile</p><h1>Player passport</h1>
        <p>{passport.initials} · {passport.ageBand} · {passport.position}</p>
        <div className="workflow-links">
          {passport.consent?.captureAllowed && <a className="button button-primary" href={`/capture?player=${passport.id}`}>Capture another drill</a>}
          <Link className="button button-persona" href={`/dossiers/${passport.id}/print`}>Print Tactical Dossier</Link>
        </div>
      </header>
      <div className="passport-grid">
        <PlayerCard initials={passport.initials} bracket={passport.ageBand} position={passport.position}
          hub={hubLabel(passport.stateCode, passport.districtCode)} scores={passport.scores} />
        <BenchmarkRadar scores={passport.scores} />
      </div>
      {passport.scores.some((score) => score.tier === "flagged_retest")
        && <p>A flagged result needs a retest. It is omitted from the comparison. <Link href="/appeals">View appeal options</Link></p>}
      <section className="provenance">
        <h2>Provenance timeline</h2>
        <ul className="workflow-list match-timeline">
          {([["school", "School endorsement"], ["squad", "12-Player Squad"], ["solo", "Solo provenance"]] as const)
            .map(([pathway, label]) => <li key={pathway}>
              <details><summary>{label}</summary><p>{provenance.rows.find((item) => item.pathway === pathway)?.state ?? "No claim recorded"}</p>
                {pathway === "school" && identity.role === "player_guardian" &&
                  <p>Verified teachers can record school evidence from their assigned roster.</p>}
                {pathway === "solo" && identity.role === "player_guardian" && passport.consent?.captureAllowed && benchmark &&
                  <WorkflowButton path={endorsementsPath} method="POST" csrfToken={identity.csrfToken}
                    body={{ pathway: "solo", benchmarkId: benchmark.id }} label="Record solo provenance" success="Solo provenance recorded." />}
              </details>
            </li>)}
        </ul>
        {provenance.votes.map((claimId, index) => <section key={claimId} className="dugout squad-vote">
          <h3>Eligible squad confirmation {index + 1}</h3>
          <WorkflowButton path={`/api/v1/endorsements/${claimId}/confirmations`} method="POST" csrfToken={identity.csrfToken}
            body={{ voterProfileId: passport.id, decision: "affirm" }} label="Confirm squad claim" success="Confirmation recorded." />
          <WorkflowButton path={`/api/v1/endorsements/${claimId}/confirmations`} method="POST" csrfToken={identity.csrfToken}
            body={{ voterProfileId: passport.id, decision: "decline" }} label="Decline squad claim" success="Response recorded." />
        </section>)}
        {passport.consent?.captureAllowed && identity.role === "player_guardian" && <details className="consent-controls">
          <summary>Scout sharing · {passport.consent.scoutShareAllowed ? "On" : "Off"}</summary>
          <WorkflowButton path={`/api/v1/players/${id}/consent`} method="POST" csrfToken={identity.csrfToken}
            body={{ action: passport.consent.scoutShareAllowed ? "unshare" : "share", expectedVersion: passport.consent.version }}
            label={passport.consent.scoutShareAllowed ? "Stop scout sharing" : "Allow scout sharing"} success="Sharing updated." />
        </details>}
      </section>
    </div>
  );
}
