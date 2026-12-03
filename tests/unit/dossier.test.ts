import { describe, expect, it } from "vitest";
import { buildDossier, engineVersion, type DossierInput } from "@/domain/dossier";
import { referenceVersion } from "@/domain/benchmarks";
import { squadQuorum } from "@/domain/quorum";
import { buildDossier as offlineDossier } from "../../public/offline/dossier-engine.js";

const input: DossierInput = { engineVersion, referenceVersion, bracket: "U-19", position: "GK", drills: {
  sprint20: { percentile: 75, tier: "review_ready" },
  illinois: { percentile: 40, tier: "offline_queued" },
  wall_pass: { percentile: 99, tier: "flagged_retest" },
} };

describe("deterministic dossier", () => {
  it("uses fixed drill order and classifies boundaries independently of provenance", () => {
    const dossier = buildDossier(input);
    expect(dossier.observations.map(({ drill, label, percentile }) => [drill, label, percentile])).toEqual([
      ["sprint20", "Relative strength", 75], ["illinois", "Typical range", 40], ["wall_pass", "Retest before interpretation", null],
    ]);
    expect(dossier.trialChecks[0]).toContain("footwork");
    expect(dossier.limitations.join(" ")).toContain("lower-confidence");
  });

  it("uses the same rules for serialized offline input and server input", () => {
    const local = structuredClone(input);
    local.drills.sprint20 = { percentile: 39.99, tier: "review_ready" };
    local.drills.illinois = null;
    expect(JSON.stringify(buildDossier(local))).toBe(JSON.stringify(offlineDossier(JSON.parse(JSON.stringify(local)))));
    expect(buildDossier(local).observations.map(({ label }) => label))
      .toEqual(["Development observation", "Retest before interpretation", "Retest before interpretation"]);
  });
});

describe("squad quorum", () => {
  it.each([[12,8,12,true],[12,7,12,false],[12,11,11,false],[11,11,11,false],[13,8,13,false],[13,9,13,true],[12,13,12,false]])
    ("evaluates %d eligible, %d affirmative, and %d cast", (eligible, affirmative, voted, expected) => {
      expect(squadQuorum(eligible, affirmative, voted)).toBe(expected);
    });
});
