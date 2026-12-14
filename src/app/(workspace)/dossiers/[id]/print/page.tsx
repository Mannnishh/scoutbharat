import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import { BenchmarkRadar } from "@/components/benchmark-radar";
import { PrintDossierButton } from "@/components/workflow-forms";
import { drillLabels, referenceVersion, type Drill } from "@/domain/benchmarks";
import { buildDossier, engineVersion } from "@/domain/dossier";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { HttpError } from "@/server/data/http";
import { readPassport } from "@/server/data/players";

export default async function DossierPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await resolveDemoSession(await headers());
  if (!actor || !z.uuid().safeParse(id).success) notFound();
  const passport = await readPassport(actor, id).catch((error) => {
    if (error instanceof HttpError && [403,404].includes(error.status)) notFound();
    throw error;
  });
  const evidence = (drill: Drill) => {
    const score = passport.scores.find((entry) => entry.drill === drill);
    return score ? { percentile: score.percentile, tier: score.tier } : null;
  };
  const dossier = buildDossier({
    engineVersion, referenceVersion, bracket: passport.ageBand, position: passport.position,
    drills: {
      sprint20: evidence("sprint20"), illinois: evidence("illinois"), wall_pass: evidence("wall_pass"),
    },
  });
  return <article className="shell dossier-sheet">
    <header><p className="print-provenance">Sample Profile</p><h1>Tactical scout dossier</h1>
      <p>{dossier.bracket} · {dossier.position}</p><PrintDossierButton /></header>
    <figure><BenchmarkRadar scores={passport.scores} /><figcaption>Figure 1. Synthetic benchmark percentiles. Missing or flagged axes are omitted.</figcaption></figure>
    <section><h2>Observations</h2><ul>{dossier.observations.map((item) => <li key={item.drill}>
      <strong>{drillLabels[item.drill]}</strong> · {item.label}</li>)}</ul></section>
    <section><h2>In-person trial checks</h2><ul>{dossier.trialChecks.map((item) => <li key={item}>{item}</li>)}</ul></section>
    <section><h2>Limitations</h2><ul>{dossier.limitations.map((item) => <li key={item}>{item}</li>)}</ul></section>
  </article>;
}
