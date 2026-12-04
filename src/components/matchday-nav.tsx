import { MatchdayControls } from "./demo-launcher";
import type { DemoSession } from "@/contracts/demo";

export function MatchdayNav({ session }: { session: DemoSession }) {
  const { persona } = session;
  return <div className="shell matchday">
    <nav aria-label="Matchday workspace">
      {persona === "guardian" && <a href="/capture">Capture a drill</a>}
      {persona === "teacher" && <a href="/demo#teacher-desk">Endorsements</a>}
      {persona !== "teacher" && <a href="/invites">Trial invites</a>}
      {persona === "guardian" && <a href="/appeals">Appeals</a>}
    </nav>
    <MatchdayControls initialSession={session} />
  </div>;
}
