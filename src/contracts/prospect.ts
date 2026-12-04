import { z } from "zod";
import { bands, positions } from "@/db/schema/constants";
import { hubs } from "@/domain/hubs";

export const fictionalInitials = ["V.K.", "T.R.", "M.D.", "N.S.", "J.P.", "R.B."] as const;
export const prospectCommand = z.strictObject({
  initials: z.enum(fictionalInitials),
  bracket: z.enum(bands),
  position: z.enum(positions),
  hub: z.enum(hubs.map((hub) => hub.code)),
});

export type ProspectCommand = z.infer<typeof prospectCommand>;
