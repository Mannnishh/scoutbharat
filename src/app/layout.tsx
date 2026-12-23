/* eslint-disable @next/next/no-html-link-for-pages -- Document navigation applies the camera policy for the destination route. */
import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { memberAccountsEnabled, resolveMemberSession } from "@/server/auth/member-session";
import { MatchdayNav } from "@/components/matchday-nav";
import { HeaderClearance } from "@/components/header-clearance";
import { SiteNavigation } from "@/components/site-navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ScoutBharat", template: "%s | ScoutBharat" },
  description: "A grassroots football passport, district trials board and scouting workspace for India.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const requestHeaders = await headers();
  const session = await resolveDemoSession(requestHeaders).catch(() => null);
  const member = session ? null : await resolveMemberSession(requestHeaders).catch(() => null);
  const accountHref = memberAccountsEnabled() ? "/join" : "/demo";
  const accountRole = member?.role === "player_guardian" ? "Player / Guardian"
    : member?.role === "coach_teacher" ? "Coach / PT Teacher" : "Academy Scout";
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="shell nav">
            <a className="wordmark" href="/" aria-label="ScoutBharat home">
              {/* eslint-disable-next-line @next/next/no-img-element -- The prepared local mark needs no image transformation. */}
              <img src="/images/logo-mark.webp" alt="" width="32" height="32" className="wordmark-mark" />ScoutBharat
            </a>
            <SiteNavigation accountLabel={member?.name ?? (accountHref === "/join" ? "Sign In / Join Free" : "Open Guest Pass")}
              accountHref={accountHref}
              accountAriaLabel={member ? `${member.name} — ${accountRole} account` : undefined}
              signedIn={!!(member || session)}
              workspace={session ? <MatchdayNav session={session.projection} /> : undefined} />
          </div>
        </header>
        <HeaderClearance />
        <main id="main" tabIndex={-1}>{children}</main>
        <footer className="site-footer">
          <div className="shell footer">
            <section><h2>ScoutBharat</h2><p>Make district football talent visible, wherever the game is played.</p>
              <a href="/#references">Grassroots benchmarking</a></section>
            <section><h2>Players</h2><a href="/capture">Practise a drill</a><a href="/demo">Player Guest Pass</a></section>
            <section><h2>Scouts</h2><a href="/scout">Scout workspace</a><a href="/trials">District trials board</a></section>
            <section id="privacy"><h2>Trust and privacy</h2><p>Guest passports use sample data. Adult camera practice stays in the tab. Real-minor intake requires verified guardian consent.</p>
              <a href="https://github.com/Mannnishh/scoutbharat">Project on GitHub</a>
            </section>
          </div>
        </footer>
      </body>
    </html>
  );
}
