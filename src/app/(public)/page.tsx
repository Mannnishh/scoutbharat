import { StadiumShowcase } from "@/components/stadium-showcase";
import { headers } from "next/headers";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { resolveMemberSession } from "@/server/auth/member-session";
import "./stadium.css";

export default async function Home() {
  const requestHeaders = await headers();
  const guest = await resolveDemoSession(requestHeaders).catch(() => null);
  const member = guest ? null : await resolveMemberSession(requestHeaders).catch(() => null);
  return <StadiumShowcase viewer={guest ? { mode: "guest", persona: guest.projection.persona }
    : member ? { mode: "member", firstName: member.name.trim().split(/\s+/)[0] } : { mode: "signed-out" }} />;
}
