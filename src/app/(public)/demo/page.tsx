import type { Metadata } from "next";
import { headers } from "next/headers";
import { DemoLauncher } from "@/components/demo-launcher";
import { resolveDemoSession } from "@/server/auth/demo-session";

export const metadata: Metadata = { title: "Contest demo", robots: { index: false } };
export const runtime = "nodejs";

export default async function DemoPage() {
  const requestHeaders = await headers();
  const current = requestHeaders.has("cookie")
    ? await resolveDemoSession(requestHeaders).catch(() => null)
    : null;
  return (
    <div className="shell demo-layout">
      <div className="demo-copy">
        <h1>Contest demo</h1>
        <p>Explore a fictional district football workspace as a guardian, PT teacher, or academy scout.</p>
        <p className="demo-notice">Synthetic profiles only. No camera, video upload, or personal information is needed.</p>
        <DemoLauncher initialSession={current?.projection ?? null} />
      </div>
      <aside className="fixture" aria-labelledby="fixture-title">
        <p className="fixture-kind">Synthetic passport</p>
        <h2 id="fixture-title">A.K. <span>U-15</span></h2>
        <p>Midfielder</p>
        <h3>Initial Synthetic Calibration References</h3>
        <dl>
          <div><dt>20 m sprint</dt><dd>P70</dd></div>
          <div><dt>Illinois shuttle</dt><dd>P50</dd></div>
          <div><dt>Wall pass</dt><dd>P50</dd></div>
        </dl>
        <p className="fixture-note">Illustrative scores. The example is available without a workspace.</p>
      </aside>
    </div>
  );
}
