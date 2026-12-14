import { z } from "zod";
import { bands, positions } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";
import { hubCode } from "./membership";

export const trialFormats = ["district_selection", "academy_assessment", "position_clinic"] as const;
export const trialFormatNames = {
  district_selection: "District selection",
  academy_assessment: "Academy assessment",
  position_clinic: "Position clinic",
} as const;

export const trialFilters = z.strictObject({
  state: z.enum(hubs.map(({ state }) => state)).optional(),
  bracket: z.enum(bands).optional(),
  position: z.enum(positions).optional(),
});
export const openTrialSchema = z.strictObject({
  hub: hubCode,
  bracket: z.enum(bands),
  position: z.enum(positions),
  format: z.enum(trialFormats),
  startsAt: z.iso.datetime(),
});
export const applyTrialSchema = z.strictObject({});
export type TrialFilters = z.infer<typeof trialFilters>;
export type OpenTrialInput = z.infer<typeof openTrialSchema>;
