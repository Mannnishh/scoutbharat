import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CaptureSimulator } from "@/components/capture-simulator";
import { DrillModes } from "@/components/drill-modes";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { ownDemoProfile, readPassport } from "@/server/data/players";
import { hubLabel } from "@/domain/hubs";
import { HttpError } from "@/server/data/http";
import "../practice.css";

export const runtime = "nodejs";

export default async function CapturePage({ searchParams }: { searchParams: Promise<{ player?: string | string[] }> }) {
  const actor = await resolveDemoSession(await headers());
  const { player } = await searchParams;
  const guardian = actor?.projection.persona === "guardian" ? actor : null;
  const requested = z.uuid().safeParse(player);
  if (guardian && player !== undefined && !requested.success) notFound();
  const profileId = guardian ? requested.data ?? await ownDemoProfile(guardian) : null;
  const passport = guardian && profileId ? await readPassport(guardian, profileId).catch((error) => {
    if (error instanceof HttpError && [403, 404].includes(error.status)) notFound();
    throw error;
  }) : null;
  const consent = passport?.consent;
  const guidedAvailable = Boolean(actor && passport && consent?.captureAllowed);
  return (
    <div className={`shell capture-layout studio-layout${guidedAvailable ? "" : " practice-entry"}`}>
      <header className="workflow-heading"><div className="capture-heading-row"><div><p className="section-tag">Drill studio</p><h1>Capture a drill</h1>
        <p>{guidedAvailable ? "Time your own practice on this device, use the adult camera preview, or run a guided benchmark simulation in a Guest Player workspace." : "Time real practice on this device."}</p></div>
        {passport && guidedAvailable && <a className="button button-persona" href={`/passports/${passport.id}`}>Open sample passport</a>}
      </div></header>
      {actor && passport && consent?.captureAllowed ? (
        <>
          <DrillModes key={passport.id} expiresAt={actor.projection.expiresAt}>
          <CaptureSimulator csrfToken={actor.projection.csrfToken} scores={passport.scores}
            player={{ initials: passport.initials, bracket: passport.ageBand, position: passport.position,
              hub: hubLabel(passport.stateCode, passport.districtCode) }} context={{
            account: actor.projection.workspaceId, profileId: passport.id, consentVersion: consent.version, expiresAt: actor.projection.expiresAt,
          }} />
          </DrillModes>
        </>
      ) : <>
        <aside className="practice-callout">
          {consent && <p>Capture consent was withdrawn.</p>}
          <p>Practice right away on this device, or launch a Guest Player to test guided offline sync and passports.</p>
          <a className="button button-primary" href="/demo">Start Guest Player</a>
        </aside>
        <DrillModes key={actor ? `${actor.projection.workspaceId}-${actor.projection.persona}` : "visitor"} expiresAt={actor?.projection.expiresAt} />
      </>}
    </div>
  );
}
