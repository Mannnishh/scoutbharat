import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CaptureSimulator } from "@/components/capture-simulator";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { ownDemoProfile, readPassport } from "@/server/data/players";
import { hubLabel } from "@/domain/hubs";
import { HttpError } from "@/server/data/http";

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
  return (
    <div className="shell capture-layout studio-layout">
      <header className="workflow-heading"><p className="section-tag">Drill studio</p><h1>Capture a drill</h1>
        <p>Run a synthetic benchmark attempt, connected or offline.</p></header>
      {actor && passport && consent?.captureAllowed ? (
        <>
          <Link href={`/passports/${passport.id}`}>Open synthetic passport</Link>
          <CaptureSimulator key={passport.id} csrfToken={actor.projection.csrfToken} scores={passport.scores}
            player={{ initials: passport.initials, bracket: passport.ageBand, position: passport.position,
              hub: hubLabel(passport.stateCode, passport.districtCode) }} context={{
            account: actor.projection.workspaceId, profileId: passport.id, consentVersion: consent.version, expiresAt: actor.projection.expiresAt,
          }} />
        </>
      ) : <p>{consent ? "Capture consent was withdrawn." : "Open a guardian workspace to capture."} <Link href="/demo">Contest demo</Link></p>}
    </div>
  );
}
