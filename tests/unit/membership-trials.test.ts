import { describe, expect, it } from "vitest";
import { signInSchema, signUpSchema } from "@/contracts/membership";
import { applyTrialSchema, openTrialSchema, trialFilters } from "@/contracts/open-trials";
import { bands } from "@/db/schema/constants";

const guardian = {
  email: "Guardian@example.invalid", password: "test fixture only password", role: "player_guardian",
  displayName: "S.B.", hub: "imphal", position: "MID", adult: true, guardianConsent: true,
};

describe("membership input", () => {
  it.each(bands)("requires adult and guardian confirmation for %s", (bracket) => {
    const input = { ...guardian, bracket };
    expect(signUpSchema.parse(input)).toMatchObject({ email: "guardian@example.invalid", bracket });
    for (const change of [{ guardianConsent: false }, { guardianConsent: undefined }, { adult: false }]) {
      expect(signUpSchema.safeParse({ ...input, ...change }).success).toBe(false);
    }
  });

  it("rejects role escalation, extra personal information and guest credentials", () => {
    const staff = { role: "academy_scout", email: guardian.email, password: guardian.password,
      displayName: "Sample Scout", organization: "District Academy", hub: "margao", adult: true };
    expect(signUpSchema.safeParse(staff).success).toBe(true);
    for (const change of [{ role: "admin" }, { role: "verified_scout" }, { verificationState: "verified" },
      { academyId: "academy" }, { phone: "fixture" }, { dob: "2010-01-01" }, { organization: "Contact 00000 00000" }]) {
      expect(signUpSchema.safeParse({ ...staff, ...change }).success).toBe(false);
    }
    expect(signInSchema.safeParse({ email: "scout@scoutbharat.invalid", password: staff.password }).success).toBe(false);
    expect(signInSchema.safeParse({ email: staff.email, password: "short" }).success).toBe(false);
  });
});

describe("open trials input", () => {
  it("accepts bounded lookup values and rejects client-selected applicant and ownership fields", () => {
    const post = { hub: "gumla", bracket: "U-13", position: "DEF", format: "position_clinic", startsAt: "2030-06-10T12:00:00Z" };
    expect(openTrialSchema.safeParse(post).success).toBe(true);
    expect(openTrialSchema.safeParse({ ...post, workspaceId: "outside" }).success).toBe(false);
    expect(openTrialSchema.safeParse({ ...post, startsAt: "2030-06-10" }).success).toBe(false);
    expect(trialFilters.safeParse({ state: "JH", bracket: "U-13", position: "DEF" }).success).toBe(true);
    expect(trialFilters.safeParse({ state: "anywhere" }).success).toBe(false);
    expect(applyTrialSchema.safeParse({}).success).toBe(true);
    expect(applyTrialSchema.safeParse({ profileId: "outside" }).success).toBe(false);
  });
});
