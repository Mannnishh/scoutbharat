import { randomUUID } from "node:crypto";
import Link from "next/link";
import { headers } from "next/headers";
import { CompleteInvite, WorkflowButton } from "@/components/workflow-forms";
import { venues } from "@/contracts/workflows";
import { resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import { listInvites } from "@/server/data/invites";
import { consumeLimit } from "@/server/data/rate-limit";

const slotFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default async function InvitesPage({ searchParams }: { searchParams: Promise<{ cursor?: string }> }) {
  const actor = await resolveWorkspaceIdentity(await headers());
  const scout = actor?.role === "verified_scout";
  if (!actor || (!scout && actor.role !== "player_guardian")) return <div className="shell workflow-layout">
    <h1>Trial invites</h1><p>Open a guardian or scout workspace with a <Link href="/demo">Guest Pass</Link>.</p></div>;
  await consumeLimit(`trial:read:${actor.userId}`, 60, 60_000);
  const { cursor } = await searchParams;
  const page = await listInvites(actor, { cursor: typeof cursor === "string" && cursor.length <= 256 ? cursor : undefined }, randomUUID())
    .catch((error: unknown) => {
      if (error instanceof Error && error.message === "invalid_cursor") return listInvites(actor, {}, randomUUID());
      throw error;
    });
  return <div className="shell workflow-layout">
    <header className="workflow-heading"><p className="section-tag">Matchday schedule</p><h1>Trial invites</h1><p>Trial arrangements in this synthetic workspace.</p></header>
    {!page.data.length && <p>No trial invites yet. {scout && <Link href="/scout">Find a prospect in Scout Radar.</Link>}</p>}
    <ul className="workflow-list match-timeline">{page.data.map((invite) => {
      const path = `/api/v1/trial-invites/${invite.id}`;
      return <li key={invite.id}>
        <div className="row-heading"><h2>{invite.initials}</h2><span className="workflow-status">{invite.status}</span></div>
        {invite.slotAt && <p>{venues[invite.venueCode as keyof typeof venues]} · {slotFormat.format(invite.slotAt)} IST</p>}
        {invite.outcome && <p>Outcome: {invite.outcome.replaceAll("_", " ")}</p>}
        {invite.discrepancy && <p>Private review signal: {invite.discrepancy.replaceAll("_", " ")}</p>}
        {invite.canAct && invite.status === "sent" && <div className="workflow-links">
          {scout ? <WorkflowButton path={path} csrfToken={actor.csrfToken} label="Withdraw invite" success="Invite withdrawn." body={{ action: "withdraw" }} />
            : <>
              <WorkflowButton path={path} csrfToken={actor.csrfToken} label="Accept invite" success="Invite accepted." body={{ action: "accept" }} />
              <WorkflowButton path={path} csrfToken={actor.csrfToken} label="Decline invite" success="Invite declined." body={{ action: "decline" }} />
            </>}
        </div>}
        {invite.canComplete
          ? <CompleteInvite id={invite.id} csrfToken={actor.csrfToken} /> : null}
      </li>;
    })}</ul>
    {page.nextCursor && <Link href={`/invites?cursor=${encodeURIComponent(page.nextCursor)}`}>Next invites</Link>}
  </div>;
}
