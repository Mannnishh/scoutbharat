import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { connection } from "next/server";
import { resolveDemoSession } from "@/server/auth/demo-session";
import { MatchdayNav } from "@/components/matchday-nav";
import { HeaderClearance } from "@/components/header-clearance";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ScoutBharat", template: "%s | ScoutBharat" },
  description: "A grassroots football passport for India. Explore the synthetic ScoutBharat contest demo.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  const session = await resolveDemoSession(await headers()).catch(() => null);
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="shell nav">
            <Link className="wordmark" href="/" aria-label="ScoutBharat home"><span aria-hidden="true" />ScoutBharat</Link>
            <Link className="nav-link" href="/demo" prefetch={false}>Contest demo</Link>
          </div>
          {session && <MatchdayNav session={session.projection} />}
        </header>
        <HeaderClearance />
        <main id="main" tabIndex={-1}>{children}</main>
        <footer className="shell footer">ScoutBharat <span>Grassroots football, India</span></footer>
      </body>
    </html>
  );
}
