import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BenchmarkRadar } from "@/components/benchmark-radar";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { HttpError } from "@/server/data/http";
import { readPassport } from "@/server/data/players";

export const runtime = "nodejs";

export default async function PassportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const actor = await resolveDemoSession(await headers());
  if (!actor) notFound();
  const passport = await readPassport(actor, id).catch((error) => {
    if (error instanceof HttpError && [403, 404].includes(error.status)) notFound();
    throw error;
  });
  return (
    <div className="shell capture-layout">
      <header><h1>Synthetic passport</h1><p>{passport.initials} · {passport.ageBand} · {passport.position}</p></header>
      {passport.consent?.captureAllowed && <Link href="/capture">Capture another drill</Link>}
      <p><Link href={`/dossiers/${passport.id}/print`}>Open tactical dossier</Link></p>
      <BenchmarkRadar scores={passport.scores} />
      {passport.scores.some((score) => score.tier === "flagged_retest")
        && <p>A flagged result needs a retest. It is omitted from the comparison. <Link href="/appeals">View appeal options</Link></p>}
    </div>
  );
}
