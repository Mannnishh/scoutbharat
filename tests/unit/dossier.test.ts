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
  it.each([
    [100, "review_ready", "Relative strength"], [75, "review_ready", "Relative strength"],
    [74.99, "review_ready", "Typical range"], [40, "offline_queued", "Typical range"],
    [39.99, "review_ready", "Development observation"], [0, "review_ready", "Development observation"],
    [null, "review_ready", "Retest before interpretation"], [90, "flagged_retest", "Retest before interpretation"],
  ] as const)("classifies %s at %s for all three metrics", (percentile, tier, label) => {
    const evidence = { percentile, tier };
    const sample = { ...input, drills: { sprint20: evidence, illinois: evidence, wall_pass: evidence } };
    const output = buildDossier(sample);
    expect(output.observations.map((row) => row.label)).toEqual([label, label, label]);
    expect(offlineDossier(JSON.parse(JSON.stringify(sample)))).toEqual(output);
  });

  it.each([
    ["GK", "Check ready position and lateral footwork.", "Observe distribution after a clean collection."],
    ["DEF", "Observe recovery angles in a 1v1.", "Check the first pass after a regain."],
    ["MID", "Observe scanning before receiving.", "Check first touch and passing under pressure."],
    ["FWD", "Observe acceleration into space off the ball.", "Check finishing after a moving receive."],
  ] as const)("preserves the %s check set and projects only dossier fields", (position, first, second) => {
    const extra = { ...input, position, dob: "2009-02-03", phone: "+910000000000", id: "private-fixture" };
    const output = buildDossier(extra);
    expect(output.trialChecks).toEqual([first, second]);
    expect(Object.keys(output).sort()).toEqual(["bracket", "engineVersion", "limitations", "observations", "position", "referenceVersion", "trialChecks"]);
    for (const value of [extra.dob, extra.phone, extra.id]) expect(JSON.stringify(output)).not.toContain(value);
    expect(offlineDossier(JSON.parse(JSON.stringify(extra)))).toEqual(output);
  });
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
  it.each([[12,8,12,true],[12,7,12,false],[12,11,11,false],[11,11,11,false],[13,8,13,false],[13,9,13,true],[14,9,14,false],[14,10,14,true],[15,10,15,true],[12,13,12,false],[11,12,12,false],[12,8,13,false]])
    ("evaluates %d eligible, %d affirmative, and %d cast", (eligible, affirmative, voted, expected) => {
      expect(squadQuorum(eligible, affirmative, voted)).toBe(expected);
    });
});
