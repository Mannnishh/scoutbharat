# ScoutBharat — a grassroots football passport for India

**India’s grassroots talent isn’t missing — visibility is.**

A player can run the fastest sprint in a district trial and still never reach an academy shortlist. Timing-gate systems can cost ₹50,000+ and scouts can’t visit 600+ districts. [Timing equipment example](https://www.browertiming.com/shop-timing-gates/p/smart-brower-tci-sprint-timing-hjw9h) · [District context](https://www.niti.gov.in/sites/default/files/2024-07/SDG_India_Index_2023-24.pdf#page=35)

ScoutBharat turns a basic smartphone and a standard 22 cm football into an offline-first, fraud-resistant football passport. A scout can see how a result was obtained, which attempts need a retest and what to check in person. An offline attempt keeps its lower confidence after reconnecting.

**₹0.00 operating cost** for the local demo and eligible non-commercial hosting within free quotas. Child privacy was a design constraint from day one. The public demo uses fictional players, synthetic benchmarks and isolated workspaces. The [DPDP design decisions](docs/STAGE_1_UNDERSTAND.md) precede any future real-minor intake.

## Judge walkthrough

**90 seconds** · [Open ScoutBharat](https://scoutbharat.vercel.app/)

1. **0–15 seconds · Matchday.** Tap open turf to bounce the stitched ball in the Blender stadium. The grass and lighting render locally with Three.js. Reduced motion uses a static poster.
2. **15–35 seconds · [Drill Arena](https://scoutbharat.vercel.app/capture).** Start and stop the millisecond stopwatch or count wall passes. The optional adult-only motion gate uses changes in pixels on this device. Practice stays in memory and never becomes scout evidence.
3. **35–50 seconds · [Scout Radar](https://scoutbharat.vercel.app/scout).** Filter four sample profiles from Imphal, Malappuram, Margao and Gumla by position or age bracket. No account is needed.
4. **50–90 seconds · [Guest Pass](https://scoutbharat.vercel.app/demo).** Choose Guest Player, Coach or Scout for a private 24-hour workspace. As Player, run a guided simulation. Once offline readiness appears, disconnect, reload Capture, save an attempt and reconnect to sync. Switch to Scout, open a dossier and preview the A4 print. Explore [Open Trials](https://scoutbharat.vercel.app/trials) by state, bracket and position.

For an extended check, use Coach to inspect school and squad provenance. As Scout, send a trial invite, then switch to Guardian to accept it. Try consent withdrawal last. The [release runbook](docs/STAGE_6_DOCUMENT.md) covers isolation, revocation and rollback.

## Live today vs honest future scope

| Live today | Before real-world use |
|---|---|
| Synthetic passports, consent controls and appeals | Legal review, verified guardian consent and safeguarding procedures before any real-minor intake |
| Manual timing, experimental pixel motion gate and synthetic percentile references | Field-calibrated computer vision, measured timing accuracy and representative benchmarks |
| Adult accounts on local SQLite and hosted Guest Pass workspaces | Independent identity and organization verification for real scouting |
| Chromium software WebGL and simulated camera tests | Physical low-end Android camera, GPU and offline testing, plus Firefox and WebKit checks |

![ScoutBharat architecture and synthetic capture-to-dossier flow](docs/architecture.svg)

## 8-stage build and PR ledger

[Evidence pack](docs/CODEX_EVIDENCE_PACK.md) · [Repository rules](AGENTS.md)

| Stage | Evidence | Pull requests |
|---|---|---|
| 1 · Understand | [Problem, trust and privacy](docs/STAGE_1_UNDERSTAND.md) | Owner-approved baseline |
| 2 · Plan | [Architecture and contracts](docs/STAGE_2_PLAN.md) | Owner-approved plan |
| 3 · Build | [Foundation, offline capture and scouting](docs/CODEX_EVIDENCE_PACK.md#stage-3a-verification) | [#1](https://github.com/Mannnishh/scoutbharat/pull/1) · [#2](https://github.com/Mannnishh/scoutbharat/pull/2) · [#3](https://github.com/Mannnishh/scoutbharat/pull/3) |
| 4 · Test | [Regression matrix](docs/STAGE_4_TEST_MATRIX.md) | [#4](https://github.com/Mannnishh/scoutbharat/pull/4) |
| 5 · Review | [Safeguarding audit](docs/STAGE_5_REVIEW.md) | [#5](https://github.com/Mannnishh/scoutbharat/pull/5) |
| 6 · Document | [Runbook](docs/STAGE_6_DOCUMENT.md) and product upgrades | [#6](https://github.com/Mannnishh/scoutbharat/pull/6) · [#7](https://github.com/Mannnishh/scoutbharat/pull/7) |
| 7 · Ship | [Hosted verification](docs/STAGE_7_SHIP.md), stadium, practice and branding follow-ups | [#8](https://github.com/Mannnishh/scoutbharat/pull/8) · [#9](https://github.com/Mannnishh/scoutbharat/pull/9) · [#10](https://github.com/Mannnishh/scoutbharat/pull/10) · [#11](https://github.com/Mannnishh/scoutbharat/pull/11) |
| 8 · Automate | [Read-only checks and CI](docs/STAGE_8_AUTOMATE.md) | [#12](https://github.com/Mannnishh/scoutbharat/pull/12) · Open for review |

## Local setup and verification

Use Node.js 22 or newer, npm and Git. The default local SQLite setup needs no remote credentials. See [.env.example](.env.example) for optional settings.

```sh
npm ci
npm run db:migrate
npx playwright install chromium
npm run dev
```

Open [localhost:3000](http://localhost:3000/). Stop the dev server before running the checks. Playwright builds and starts its own server with isolated synthetic SQLite fixtures.

```sh
npm run verify:evidence
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:e2e
npm run build
npm audit --audit-level=high
git diff --check
```
