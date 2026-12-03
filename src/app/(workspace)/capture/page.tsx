import Link from "next/link";
import { headers } from "next/headers";
import { CaptureSimulator } from "@/components/capture-simulator";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { ownDemoProfile, readPassport } from "@/server/data/players";

export const runtime = "nodejs";

export default async function CapturePage() {
  const actor = await resolveDemoSession(await headers());
  const profileId = actor ? await ownDemoProfile(actor) : null;
  const passport = actor && profileId ? await readPassport(actor, profileId) : null;
  const consent = passport?.consent;
  return (
    <div className="shell capture-layout">
      <header><h1>Capture a drill</h1><p>Run a synthetic benchmark attempt, connected or offline.</p></header>
      {actor && passport && consent?.captureAllowed ? (
        <>
          <Link href={`/passports/${passport.id}`}>Open synthetic passport</Link>
          <CaptureSimulator csrfToken={actor.projection.csrfToken} context={{
            account: actor.projection.workspaceId, profileId: passport.id, consentVersion: consent.version, expiresAt: actor.projection.expiresAt,
          }} />
        </>
      ) : <p>{consent ? "Capture consent was withdrawn." : "Open a guardian workspace to capture."} <Link href="/demo">Contest demo</Link></p>}
    </div>
  );
}
