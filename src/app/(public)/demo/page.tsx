import type { Metadata } from "next";
import { headers } from "next/headers";
import { DemoLauncher } from "@/components/demo-launcher";
import { ProspectBuilder } from "@/components/prospect-builder";
import { WorkflowButton } from "@/components/workflow-forms";
import { resolveDemoSession, resolveWorkspaceIdentity } from "@/server/auth/demo-session";
import { resolveMemberSession } from "@/server/auth/member-session";
import { teacherEndorsementOptions } from "@/server/data/endorsements";
import { listCustomProspects } from "@/server/data/prospects";
import Link from "next/link";

export const metadata: Metadata = { title: "Guest Pass", robots: { index: false } };
export const runtime = "nodejs";

export default async function DemoPage() {
  const requestHeaders = await headers();
  const current = requestHeaders.has("cookie")
    ? await resolveDemoSession(requestHeaders).catch(() => null)
    : null;
  const actor = current ? await resolveWorkspaceIdentity(requestHeaders) : null;
  const member = current ? null : await resolveMemberSession(requestHeaders);
  const custom = actor?.role === "player_guardian" ? await listCustomProspects(actor) : [];
  const assignments = actor?.role === "coach_teacher" ? await teacherEndorsementOptions(actor) : [];
  return (
    <div className="shell demo-layout">
      <div className="demo-copy">
        <h1>Guest Pass</h1>
        <p>Choose a role to open a private 24-hour football workspace.</p>
        <p className="demo-notice">Guest workspaces use sample profiles. No email, camera or uploads required.</p>
        <DemoLauncher initialSession={current?.projection ?? null} memberActive={!!member} />
        {!current && !member && <p><Link className="nav-link" href="/join">Sign in or create an account</Link></p>}
      </div>
      <aside className="fixture dugout tactical-portal" aria-labelledby="fixture-title">
        <h2 id="fixture-title">Choose a matchday role</h2>
        <dl>
          <div><dt>Player &amp; Guardian</dt><dd>Simulate a drill, keep an offline attempt or build a fictional passport.</dd></div>
          <div><dt>School PT Teacher / Coach</dt><dd>Record school or squad provenance within an assigned roster.</dd></div>
          <div><dt>Verified Academy Scout</dt><dd>Compare consented synthetic results and send a trial invite.</dd></div>
        </dl>
        <h3>Initial Synthetic Calibration References</h3>
        <p className="fixture-note">Illustrative scores are available on the home pitch.</p>
      </aside>
      {actor?.role === "player_guardian" && <section className="demo-tools">
        <h2>Build Your Synthetic Player Card</h2>
        <p>Choose fictional presets. Cards start private and show scores after capture.</p>
        <ProspectBuilder csrfToken={actor.csrfToken} count={custom.length} />
        {custom.length > 0 && <nav className="workflow-links" aria-label="Saved synthetic players">
          {custom.map((profile) => <Link key={profile.id} href={`/passports/${profile.id}`}>{profile.initials} · {profile.position}</Link>)}
        </nav>}
      </section>}
      {actor?.role === "coach_teacher" && <section id="teacher-desk" className="demo-tools">
        <h2>Teacher endorsement desk</h2><p>School assignments and squad rosters determine which actions are available.</p>
        <ul className="workflow-list match-timeline">{assignments.map((entry) => <li key={entry.id + (entry.squadId ?? "")}>
          <h3>{entry.initials}</h3>
          <div className="workflow-links">
            {entry.schoolBenchmarkId && <WorkflowButton path={`/api/v1/players/${entry.id}/endorsements`}
              method="POST" csrfToken={actor.csrfToken} label="Record school endorsement" success="School endorsement recorded."
              body={{ pathway: "school", benchmarkId: entry.schoolBenchmarkId, gradeConsistency: "unavailable" }} />}
            {entry.squadId && <WorkflowButton path={`/api/v1/players/${entry.id}/endorsements`}
              method="POST" csrfToken={actor.csrfToken} label="Open squad confirmation" success="Squad confirmation opened."
              body={{ pathway: "squad", squadId: entry.squadId }} />}
          </div>
        </li>)}</ul>
      </section>}
    </div>
  );
}
