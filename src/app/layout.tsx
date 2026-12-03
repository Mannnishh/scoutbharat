import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "ScoutBharat", template: "%s | ScoutBharat" },
  description: "A grassroots football passport for India. Explore the synthetic ScoutBharat contest demo.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="shell nav">
            <Link className="wordmark" href="/" aria-label="ScoutBharat home"><span aria-hidden="true" />ScoutBharat</Link>
            <Link className="nav-link" href="/demo">Contest demo</Link>
          </div>
        </header>
        <main id="main" tabIndex={-1}>{children}</main>
        <footer className="shell footer">ScoutBharat <span>Grassroots football, India</span></footer>
      </body>
    </html>
  );
}
