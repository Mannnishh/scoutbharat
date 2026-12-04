# ScoutBharat — Decentralized, Fraud-Resistant Grassroots Football Passport

ScoutBharat gives district and rural football players a portable benchmark passport and a guardian-mediated route to scouting. Capture works offline, then syncs aggregate results with their confidence tier intact. School, squad and solo provenance provide multiple paths into the system. The contest implementation uses a workspace-scoped SQLite/LibSQL service.

**Strictly Synthetic Contest Demo / ₹0 Operation.** The demo uses invented profiles, simulated drills and a deterministic dossier engine. Local operation needs no paid services. Hosted operation depends on free-tier eligibility and quotas. [Stage 7 runbook](docs/STAGE_6_DOCUMENT.md)

![ScoutBharat architecture and synthetic capture-to-dossier flow](docs/architecture.svg)

## Local setup and verification

Use Node.js **22 or newer** and npm. From a fresh checkout, run:

```sh
npm ci
npm run db:migrate
npx playwright install chromium
npm run dev
```

Open `http://localhost:3000/demo`. The migration command prepares the local SQLite file and creates an ignored local auth secret when needed. The dev command also applies migrations. Stop the dev server before running the checks from the checkout:

```sh
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
npm run build
```

Playwright starts its own production build and server with an isolated synthetic SQLite database.

| Variable in [.env.example](.env.example) | Local setup |
|---|---|
| `DATABASE_URL` | Defaults to `file:./scoutbharat.db`. |
| `DATABASE_AUTH_TOKEN` | Leave blank for local SQLite. |
| `BETTER_AUTH_SECRET` | Leave unset to use the generated local secret. |
| `BETTER_AUTH_URL` | Defaults to `http://localhost:3000`. Use the exact browser origin for custom local configuration. |

## Judge walkthrough

1. At `/demo`, select **Start demo workspace**. It starts as **Guardian** and expires after 24 hours. Use the launcher to switch personas within that workspace.
2. Under **Guardian**, choose **Capture a drill**, check **Course marked and clear**, show the gesture prompt and save a synthetic attempt. Open the synthetic passport to inspect its result. For offline capture, wait for **Offline capture ready on this device**, disconnect in browser network tools and reload `/capture`. Save an attempt in the offline shell, reload, reconnect and choose **Sync now**. A passing offline attempt remains `offline_queued`.
3. Guardian consent is exposed through `POST /api/v1/players/{id}/consent`. Use the player ID from the passport and its current `consent.version` from `GET /api/v1/players/{id}`. Submit JSON with `action` set to `share`, `unshare` or `withdraw` and `expectedVersion` set to that version. Use the same origin and the session's `x-csrf-token` from `GET /api/auth/get-session` (`data.csrfToken`). Withdrawal ends capture access in the current workspace, so try it after the capture demo. At `/appeals`, open an appeal on a seeded disputed result and optionally withdraw it.
4. Switch to **PT teacher** and open **Endorsements** to see the assigned synthetic roster. The desk offers a school endorsement when a school-assigned player has benchmark evidence, and squad claim creation when the player is on the teacher's roster. Squad confirmation requires at least 12 eligible votes and a two-thirds affirmative quorum. The [integration suite](tests/integration/demo.test.ts) exercises the eligible synthetic voters.
5. Switch to **Academy scout**, open **Scout Radar**, and filter by bracket, position, region, drill or percentile. Filter State to Manipur for a seeded prospect. Choose **Open dossier** and **Print dossier** for A4 output with synthetic provenance. Send a trial invite from Radar using a future slot within 30 days. Switch back to Guardian, open **Trial invites**, and accept it.

## Operating limits

The Guardian's **Build Your Synthetic Player Card** form creates up to three private players per workspace from fictional presets. Open a saved passport to capture for that player, then choose whether to allow scout sharing. Pending attempts survive switches between owned players in the same workspace. Sync works on the player opened in Capture.

The percentile references are synthetic calibration examples. Liveness and measurement checks are simulations, and the contest build does not open the camera or collect real minors' data. A 24-hour workspace expiry ends access. Bounded database cleanup occurs during later demo launches.

Local SQLite and Chromium were verified, including offline reconnect, responsive layouts and A4 PDF. Firefox and WebKit offline behavior, physical low-end Android devices, live capture, and hosted Turso/Vercel behavior remain unverified. [Test matrix](docs/STAGE_4_TEST_MATRIX.md) · [Safeguarding review](docs/STAGE_5_REVIEW.md) · [Evidence pack](docs/CODEX_EVIDENCE_PACK.md)
