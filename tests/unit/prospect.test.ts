import { expect, it } from "vitest";
import { prospectCommand } from "@/contracts/prospect";
import { hubLabel } from "@/domain/hubs";

const draft = { initials: "T.R.", bracket: "U-19", position: "GK", hub: "gumla" };

it("accepts only the synthetic card presets and rejects identity or trust fields", () => {
  expect(prospectCommand.parse(draft)).toEqual(draft);
  expect(hubLabel("JH", "Gumla")).toBe("Gumla, Jharkhand");
  for (const extra of [{ initials: "Free text" }, { hub: "unknown" }, { dob: "2009-01-01" },
    { email: "private@example.invalid" }, { tier: "review_ready" }, { percentile: 99 }, { workspaceId: "other" }]) {
    expect(prospectCommand.safeParse({ ...draft, ...extra }).success).toBe(false);
  }
});
