import Link from "next/link";
import { MatchdayControls } from "./demo-launcher";
import type { DemoSession } from "@/contracts/demo";

const badges = { guardian: "Guardian", teacher: "PT Teacher", scout: "Academy Scout" } as const;

export function MatchdayNav({ session }: { session: DemoSession }) {
  const { persona } = session;
  return <div className="shell matchday">
    <div className="matchday-identity"><span>Matchday</span><strong>{badges[persona]}</strong></div>
    <nav aria-label="Matchday workspace">
      {persona === "guardian" && <Link href="/capture" prefetch={false}>Capture a drill</Link>}
      {persona === "teacher" && <Link href="/demo#teacher-desk" prefetch={false}>Endorsements</Link>}
      {persona === "scout" && <Link href="/scout" prefetch={false}>Scout Radar</Link>}
      {persona !== "teacher" && <Link href="/invites" prefetch={false}>Trial invites</Link>}
      {persona === "guardian" && <Link href="/appeals" prefetch={false}>Appeals</Link>}
    </nav>
    <MatchdayControls initialSession={session} />
  </div>;
}
