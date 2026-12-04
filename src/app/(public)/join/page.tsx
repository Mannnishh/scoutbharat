import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { DemoLauncher } from "@/components/demo-launcher";
import { MemberForm, MemberSignOut } from "@/components/member-form";
import { WorkflowButton } from "@/components/workflow-forms";
import { hubs } from "@/domain/hubs";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { memberAccountsEnabled, resolveMemberSession } from "@/server/auth/member-session";
import { canPostTrial, trialApplicant } from "@/server/data/open-trials";

export const metadata: Metadata = { title: "Join", robots: { index: false } };
const roles = { player_guardian: "Player / Guardian", coach_teacher: "Coach / PT Teacher", verified_scout: "Academy Scout", admin: "Admin" };

export default async function JoinPage() {
  const requestHeaders = await headers();
  const guest = await resolveDemoSession(requestHeaders);
  const member = guest ? null : await resolveMemberSession(requestHeaders);
  const actor = member && { ...member, mode: "member" as const };
  const applicant = await trialApplicant(actor);
  const hub = member && hubs.find(({ code }) => code === member.hub);
  return <div className="shell demo-layout">
    <section className="demo-copy">
      <h1>{member ? "Your account" : "Join ScoutBharat"}</h1>
      {member ? <>
        <p>{member.name} · {roles[member.role]}{hub ? ` · ${hub.city}, ${hub.name}` : ""}</p>
        {applicant ? <section className="fixture">
          <h2>Sample Profile</h2>
          <p>{applicant.bracket} · {applicant.position}. {applicant.hasConsent ? "Trial applications enabled." : "Guardian consent withdrawn."}</p>
          {applicant.hasConsent && <WorkflowButton path="/api/v1/account/consent" csrfToken={member.csrfToken} method="POST"
            body={{ action: "withdraw" }} label="Withdraw guardian consent" success="Guardian consent withdrawn." />}
        </section> : <p>{canPostTrial(actor) ? "Verified for district trial posting." : "Verification is pending for district trial posting."}</p>}
        <div className="workflow-links"><Link className="nav-link" href="/trials">Browse district trials</Link>
          <MemberSignOut csrfToken={member.csrfToken} /></div>
      </> : guest ? <p>End your guest session to sign in or create an account.</p>
        : memberAccountsEnabled() ? <MemberForm /> : <p>Use a Guest Pass to explore ScoutBharat on this deployment.</p>}
    </section>
    <aside className="fixture dugout">
      <h2>1-Click Guest Pass</h2>
      <p>Open a private 24-hour workspace with sample profiles. No email needed.</p>
      <DemoLauncher initialSession={guest?.projection ?? null} memberActive={!!member} />
    </aside>
  </div>;
}
