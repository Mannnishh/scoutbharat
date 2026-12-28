# ScoutBharat · Codex evidence pack

## Completed setup

| Work | Status | Model | Capabilities and artifacts | Verification |
|---|---|---|---|---|
| Setup and skill discovery | Complete | GPT-6.2 Sol (Light) | Mechanical setup and skill search using Vercel's `find-skills`. Compared candidate scope, publisher, installs and repository stars. | Read the full CLI output and confirmed the repository root and `main` branch. Recommendations preceded installation. |
| Skill installation and supply-chain audit | Complete | GPT-6.2 Sol (Light) | Installed eight vetted Codex skills under `.agents/skills/` and generated [`skills-lock.json`](../skills-lock.json). Baseline commit `fe9743a6e6fbf29220b497e5c1a78154b377a56b`. | Scanned 120/120 files as UTF-8. Zero suspicious scripts or binaries detected by the file inventory and pattern scan. `next-best-practices` came from the exact upstream folder after CLI discovery failed. Its files are committed and absent from the CLI-generated lockfile. |

Model labels are recorded as supplied for this build log. The commit SHAs identify the recorded artifacts.

### Animation skills · UI upgrade preparation

Installed `find-animation-opportunities` and `improve-animations` project-locally for Codex from `emilkowalski/skills` at `f2a50de0df80919bea4a498af1c7d2b38bce5ebf`. All four files under the two new skill directories decoded as strict UTF-8 Markdown. The inventory and script-pattern scan found no executable files, binaries, symlinks or suspicious script patterns. The upstream text references optional sibling skills for choreography and delegated execution review. The two installed skills cover motion discovery and audit planning. [Source](https://github.com/emilkowalski/skills)

## Eight build stages

| Stage | Status | Model and rationale | Capabilities and artifacts | Verification |
|---|---|---|---|---|
| 1. Understand | Approved | GPT-6.2 Sol (High) — domain benchmarks, anti-fraud design and DPDP child privacy have high architectural impact. | Primary-source research and the project `security-best-practices` skill, including the browser JavaScript, React and Next.js security references. Artifacts are [Stage 1 Understand](STAGE_1_UNDERSTAND.md) and this evidence pack. | Owner approved synthetic-only public demo, U-19 coverage, offline/retest/appeal tiers and the no-LLM stack. Stage 2 records the changed decisions. Field results, legal clearance, free-tier operations and implementation controls remain unverified. |
| 2. Plan | Approved | GPT-6.2 Sol (High) — auth, offline evidence, data model and trust decisions govern multiple implementation stages. | Referenced `next-best-practices`, `security-best-practices`, `better-auth-best-practices`, `frontend-design`, `tailwind-design-system`, `code-simplification`, `vitest`, and `playwright-best-practices`. Delivered [Stage 2 Plan](STAGE_2_PLAN.md), [AGENTS.md](../AGENTS.md) and this update. | Owner approved 24-hour workspaces, shared U-19 anchors, trust tiers and the online/offline CSP split. Artifact SHA recorded below. |
| 3. Build | 3A–3C merged | GPT-6.2 Sol (High) — workspace isolation, capture integrity and independent trust decisions govern scout visibility. | Next.js foundation, synthetic auth, benchmark and trust engines, offline capture, Scout Radar, printable dossiers and trial workflows. | Stage-specific verification recorded below. |
| 4. Test | Approved | GPT-6.2 Sol (Medium) — system contracts and core logic are settled. This stage expands deterministic coverage against the approved release matrix. | `vitest`, `playwright-best-practices`, `security-best-practices`. See the [Stage 4 test matrix](STAGE_4_TEST_MATRIX.md). | Local SQLite and Chromium. Browser and deployment gaps are recorded in the matrix. |
| 5. Review | Approved | GPT-6.2 Sol (High) — safeguarding, adversarial authorization and evidence integrity cross storage and service boundaries. | `security-best-practices`, `better-auth-best-practices`, `next-best-practices` and `code-simplification`. See the [Stage 5 audit](STAGE_5_REVIEW.md). | Reviewed locally against the synthetic contest scope. The final Codex review had zero findings. Provider and device assumptions are recorded in the audit. |
| 6. Document | Approved | GPT-6.2 Sol (Light) · Synthesized verified repository artifacts and operating facts. | [README](../README.md), [architecture SVG](architecture.svg), [deployment runbook](STAGE_6_DOCUMENT.md) and this evidence update. | Verified repository paths, routes, npm scripts, Markdown links, SVG XML and the documentation-only diff. Codex review completed with zero findings. Hosted steps are pending Stage 7. |
| 7. Ship | Merged & verified | GPT-6.2 Sol (Medium) · Hosted smoke, security checks and release documentation. | Playwright and security best practices. [Hosted verification](STAGE_7_SHIP.md) and [README](../README.md). | PR #7 deployed and PR #8 merged at `ebd9931`. HTTP, Chromium and authorization checks passed. Previous deployment checked as a rollback candidate. |
| 8. Automate | Complete | GPT-6.2 Sol (Medium) · Repeatable checks against settled release contracts. | [Stage 8](STAGE_8_AUTOMATE.md), [checker](../scripts/verify-evidence.mjs), [CI](../.github/workflows/ci.yml) and [scheduled checks](../.github/workflows/scheduled-checks.yml). | PR #12 local verification recorded below. |

### Model & Reasoning-Effort Discipline Summary

| Effort | Why it fit the task | Examples |
|---|---|---|
| Light | Consolidate verified documentation or record an approved policy. | PR #6 runbook and PR #7 landing budget update |
| Medium | Exercise settled contracts and verify release behavior. | PR #4 regression matrix, PR #8 hosted checks, PR #12 automation |
| High | Trace decisions across authorization, storage, trust and privacy boundaries. | PRs #1–#3 foundation and workflows, PR #5 safeguarding |
| Extra High | Reconcile shader output, camera framing and contrast across five chapters and two screen sizes. | PR #9 final colored-ball and twilight polish |

### ₹0.00 Cost, Privacy & Security Ledger

| Boundary | Evidence |
|---|---|
| Operating cost | Local SQLite and deterministic TypeScript rules require zero paid APIs or LLMs. Hosted ₹0.00 operation depends on Vercel Hobby and Turso Free eligibility and quotas. |
| Assets and CSP | Local fonts, Three.js and stadium model. Zero external CDNs or font requests in tested landing flows. Strict nonce CSP online and static policy offline. |
| Privacy | Zero raw media uploads in tested flows. Adult camera practice stays in the tab. Synthetic workspaces isolate profiles and enforce consent at access time. |
| PR #1 | Local review disabled raw auth error logging and separated rate-limit windows. Codex reported zero findings. |
| PR #2 | Codex caught disconnected retakes. A connected retake now links to the same player's offline drill without upgrading the original confidence. |
| PR #3 | Codex caught appeal conflicts and stale restoration authority. Independent reviewers and decision-bound restoration protect the current ruling. |
| PR #5 | Codex caught stale queue pruning and inconsistent error bounds. Scoped transaction checks protect new workspaces and offline validation matches the API. |
| PR #7 | Codex caught stale scores after partial sync and reopening during backoff. Pending overrides now reload from the active profile's outbox. |

## Stage 1 provenance

Stage 1 artifact commit `19a181dac4086116bbe8e4bbb9911efbe048d37d` records both documents. This follow-up records the SHA in the evidence pack so the original artifact commit remains addressable.

## Stage 2 provenance

Stage 2 artifact commit `f530309795eed2ccb546e6db60bf9de8bd196916` records the plan, engineering rules and evidence update. This follow-up records its stable SHA.

## Stage 3A verification

Skills used: `next-best-practices`, `security-best-practices`, `better-auth-best-practices`, `tailwind-design-system`, `frontend-design`, `code-simplification`, `vitest`, and `playwright-best-practices`.

Local setup requires Node.js 22+ and npm. Run `npm ci` and `npm run dev` for the dev server. The setup migrates a local ignored SQLite file and generates an ignored local auth secret when one is absent. Install Chromium with `npx playwright install chromium` before running the browser suite. The browser tests run against a production build on a separate disposable synthetic database.

The pinned Better Auth schema generator was compared with the SQLite migration's physical auth columns, including the database-backed auth rate-limit table. Integration tests verified that a second workspace cannot be selected by the first, that a CSRF token from another workspace is rejected and that only one concurrent persona switch can rotate a session. The demo has no public signup or password endpoint. Seeded persona credentials are generated server-side and only password hashes are stored. No capture, queue, MediaPipe, Scout Radar or trial invite workflow is exposed in this stage.

Passed locally: lint, typecheck, Vitest unit (2 tests), Vitest integration (4 tests), Playwright Chromium (2 tests), and the production build. Drizzle regeneration reported no schema changes. The clean install used the committed npm lockfile.

The local test stack uses Next.js Webpack because Turbopack's junction creation is blocked in the Windows sandbox. Dependency audit reported zero known vulnerabilities after the lockfile refresh and the targeted Drizzle Kit loader override. Turso compatibility is configured through LibSQL and environment variables. Hosted connectivity, provider eligibility and quotas remain unverified.

### PR #1 review — 2 December 2026

GitHub Codex acknowledged the fresh manual request and completed code review of `6b622af` with zero findings and no inline threads. The local security review covered `main..codex/build-foundation-auth` using `security-best-practices`, `better-auth-best-practices` and `next-best-practices`. [PR #1](https://github.com/Mannnishh/scoutbharat/pull/1) · [Codex review summary](https://github.com/Mannnishh/scoutbharat/pull/1#issuecomment-7340676273)

| Finding | Resolution |
|---|---|
| PR1-01 · Better Auth error logging could include raw database parameters on failure. | Disabled raw library logging and made database-backed session checks explicit by disabling the cookie cache. |
| PR1-02 · Rate-limit keys could collide if one scope was reused with different window lengths. | Added the window duration to the HMAC key. The guarded SQLite upsert remains atomic. The regression test covers both concurrency and independent windows. |

Local verification checked workspace-derived authorization, stale session rejection, exact Origin and session-bound CSRF checks, and the synthetic-only session projection. The browser suite verified per-response CSP nonce binding and no-store headers on demo HTML and session JSON. The tracked-path and targeted secret-pattern scans found no committed local database, private key, live environment file or matching credential. All six required commands passed on the locally hardened revision. The GitHub review above applies to the original PR head.

### Stage 3B · Offline capture and benchmark verification

Model **GPT-6.2 Sol (High)**. The scope combines deterministic benchmark math with security-sensitive consent, offline replay and session transitions. Used `next-best-practices`, `security-best-practices`, `frontend-design`, `tailwind-design-system`, `code-simplification`, `vitest` and `playwright-best-practices`.

- Added versioned synthetic reference anchors, IST-year age cutoffs, local scale and gravity calculations, and server trust classification. Offline reconnect preserves `offline_queued`.
- Added scoped passport, consent, challenge and benchmark APIs. The local audit checked fresh scope and consent on replay, atomic challenge consumption and audit, strict aggregate-only validation, and omission of private profile fields and challenge material from passport output.
- Added a static same-origin CSP shell, IndexedDB queue with persisted pause/backoff, and mobile capture and radar pages. Account transitions clear the outbox and invalidate pending setup writes. The worker caches explicit public assets only. Authenticated responses are fetched from the network and remain private.
- Verified with lint, typecheck, 16 unit tests, 9 SQLite integration tests, 4 Chromium tests, a standalone production build and npm audit (zero known vulnerabilities). Chromium covered connected capture, offline reload and sync, accessible radar, 320/360 px layouts and the initial landing transfer budget of 250 KiB.
- GitHub Codex review of `999e340` raised one P2 finding. A connected retake could not link to an offline attempt. The follow-up allows that link for the same player and drill, preserves the original confidence, and prevents a second replacement. [Review finding](https://github.com/Mannnishh/scoutbharat/pull/2#discussion_r4767606492)

The contest capture flow uses deterministic synthetic samples and never opens a camera. Field accuracy, device calibration, hosted Turso behavior and cross-browser offline behavior have not been validated.

### Stage 3C · Scout Radar, dossiers and trial trust workflows

Model **GPT-6.2 Sol (High)**. Used `next-best-practices`, `security-best-practices`, `frontend-design`, `tailwind-design-system`, `code-simplification`, `vitest` and `playwright-best-practices`. PR #2 was merged at `4a8a79b` before Stage 3C branched.

- Added the [pure dossier engine](../src/domain/dossier.ts) and generated the same rules for the static offline shell. The printable view fetches a fresh authorized passport and hands only bracket, position and evidence to the rules. A4 print uses grayscale and synthetic provenance, with no private identity or media rendered.
- Seeded synthetic prospects across Manipur, Kerala, Goa, West Bengal and Jharkhand. Scout Radar filters consented evidence and binds signed cursors to the scout and filters. Use the demo's scout persona to invite a prospect and switch to the guardian to respond.
- Added school, squad and solo endorsements, private quorum votes, invitation state transitions and independent appeals. Added [the SQL migration](../drizzle/0001_trial_workflows.sql) for the private school assignment field. Votes and claims do not affect percentile computation.
- The local audit checked consent and workspace expiry on writes, same-academy invite access, signed cursors, CSRF, private vote responses, and distinct reviewer identities. Chromium exposed stale Next.js route payloads after a persona change. Auth transitions now discard those payloads by navigating to a fresh document and clearing the scoped outbox. The admin endpoints require `SCOUTBHARAT_LOCAL_ADMIN=1`, a local SQLite database, loopback origin, dev/test runtime and an existing verified reviewer session. The public contest personas have no reviewer login.
- Verified with lint, typecheck, 25 unit tests, 13 SQLite integration tests, 5 Chromium tests, the standalone production build, and npm audit. Hosted Turso and non-Chromium print behavior remain unverified.

### PR #3 review — 3 December 2026

GitHub Codex reviewed `142886f` and raised two P1 findings in the local admin workflow. [Original review](https://github.com/Mannnishh/scoutbharat/pull/3#pullrequestreview-6165262659)

| Finding | Resolution |
|---|---|
| Exclude the original adjudicator from appeal review. [Finding](https://github.com/Mannnishh/scoutbharat/pull/3#discussion_r4781203922) | Appeals identify the current decision through its audit event. The decision author cannot begin or resolve the related appeal. |
| Bind restoration authority to the current disputed decision. [Finding](https://github.com/Mannnishh/scoutbharat/pull/3#discussion_r4781203928) | Restoration atomically consumes an upheld appeal for the current decision only. The [migration](../drizzle/0002_bind_appeal_decisions.sql) recovers prior administrative decisions from their scoped audit events. |

SQLite integration tests cover both findings for benchmark flags and endorsement suspensions. A separate reviewer can uphold and apply a current appeal. A later dispute requires a new appeal.

The follow-up review on `3be33c1` raised one P2 finding. An upheld appeal could not restore a revoked endorsement. Restoration now accepts a decision-bound appeal for a revocation, preserves any earlier suspension and returns a previously pending squad claim to quorum voting. Reinstating an attestation requires a currently verified issuer and no replacement claim. [Review request](https://github.com/Mannnishh/scoutbharat/pull/3#issuecomment-7372403408) · [Finding](https://github.com/Mannnishh/scoutbharat/pull/3#discussion_r4781938524)

The review on `5f8ac36` raised one P2 finding. An upheld appeal could leave an active school endorsement's grade mismatch in place. An independent review now authorizes a one-time correction to `unavailable` while preserving the endorsement's active state. Any separate sanction has its own appeal. [Review request](https://github.com/Mannnishh/scoutbharat/pull/3#issuecomment-7372545883) · [Finding](https://github.com/Mannnishh/scoutbharat/pull/3#discussion_r4782006150)

The final `@codex review` completed on `ad8185b0f3b4925aced858d78924507425840f2e` with zero findings. All four earlier threads were resolved. The evidence update is the only change after the reviewed commit. [Final review request](https://github.com/Mannnishh/scoutbharat/pull/3#issuecomment-7372672690) · [Final review receipt](https://github.com/Mannnishh/scoutbharat/pull/3#issuecomment-7372721723) · [Review summary](https://github.com/Mannnishh/scoutbharat/pull/3#issuecomment-7370795420)

Verification passed on the reviewed code with a clean lockfile install, lint, typecheck, 25 unit tests, 19 SQLite integration tests, 5 Chromium tests and the production build. The npm audit reported zero vulnerabilities. In-memory SQLite checks also verified both migrations' backfills against scoped legacy audit history.

### Stage 4 · Contest regression and offline E2E

Model recorded as **GPT-6.2 Sol (Medium)**. The approved system contracts and core logic are settled. Stage 4 expands deterministic verification with `vitest`, `playwright-best-practices` and `security-best-practices`.

The [release matrix](STAGE_4_TEST_MATRIX.md) maps coverage to the Stage 2 checks and records device, browser, accessibility and hosting gaps. The test suite exposed a skip-link focus bug. The sole application change makes the main landmark focusable through that link.

Verified with a clean lockfile install, lint, typecheck, **60 unit tests**, **23 SQLite integration tests**, **5 Chromium tests** and the standalone production build. The npm audit reported zero vulnerabilities.

GitHub Codex completed its review of `8d1b2e4b925cb35249d4cc2394d324a4371e0636` with zero findings and zero unresolved findings. The evidence pack is the only file changed after that review. [Review request](https://github.com/Mannnishh/scoutbharat/pull/4#issuecomment-7373177144) · [Review receipt](https://github.com/Mannnishh/scoutbharat/pull/4#issuecomment-7373216978) · [Review summary](https://github.com/Mannnishh/scoutbharat/pull/4#issuecomment-7373183062)

### Stage 5 · Safeguarding, security and code review

Model recorded as **GPT-6.2 Sol (High)**. Cross-module authorization, consent, storage and trust state changes warranted deeper review. Used `security-best-practices`, `better-auth-best-practices`, `next-best-practices` and `code-simplification`.

The [Stage 5 review](STAGE_5_REVIEW.md) records six fixes and their regressions. It covers API role and object checks, fresh session and consent enforcement, latest benchmark visibility, appeal restoration, squad eligibility, aggregate-only device storage and launcher hydration. Provider eligibility, hosted checks and any real-minor intake remain separate release decisions.

Verified with a clean lockfile install, lint, typecheck, **60 unit tests**, **26 SQLite integration tests**, **5 Chromium tests** and a standalone production build. The npm audit reported zero vulnerabilities.

GitHub Codex raised two P2 findings on `55ceb609428f187632979c45f046091ceac5bd80`. [Review request](https://github.com/Mannnishh/scoutbharat/pull/5#issuecomment-7373856509) · [Original review receipt](https://github.com/Mannnishh/scoutbharat/pull/5#pullrequestreview-6167077170)

| Finding | Resolution |
|---|---|
| A stale sync could prune attempts in a newly active workspace. [Finding](https://github.com/Mannnishh/scoutbharat/pull/5#discussion_r4782624205) | Read the context and revision together, then recheck both in the pruning transaction before any deletion. A Chromium test schedules a workspace change and a queued attempt between the snapshot and pruning. |
| Offline validation rejected course errors over 500 basis points. [Finding](https://github.com/Mannnishh/scoutbharat/pull/5#discussion_r4782624212) | Match the API's 10,000-basis-point input bound. The server still flags errors over 500 for retest. The reconnect test covers acceptance at 501 and 10,000, rejection above 10,000, and the returned trust state. |

The final `@codex review` completed on `14124e00f2c996fabe44f5d0c8849f3ebc69ec36` with zero findings. Both earlier threads were resolved. The evidence pack is the only file updated after the reviewed commit. [Final review request](https://github.com/Mannnishh/scoutbharat/pull/5#issuecomment-7374392542) · [Final review receipt](https://github.com/Mannnishh/scoutbharat/pull/5#issuecomment-7374434432) · [Review summary](https://github.com/Mannnishh/scoutbharat/pull/5#issuecomment-7373865873)

Verification on the reviewed revision passed lint, typecheck, **60 unit tests**, **26 SQLite integration tests**, **6 Chromium tests**, and the production build. The npm audit reported zero vulnerabilities.

### Stage 6 · Contest demo documentation

GitHub Codex completed review of `751e57b7d4d0b6dbf9fe187fe06a93f0ae5c7e18` with zero findings. The evidence pack is the only file updated after that review. [Review request](https://github.com/Mannnishh/scoutbharat/pull/6#issuecomment-7374676196) · [Review receipt](https://github.com/Mannnishh/scoutbharat/pull/6#issuecomment-7374713600) · [Review summary](https://github.com/Mannnishh/scoutbharat/pull/6#issuecomment-7374681023)

### Football-first UI overhaul

Model recorded as **GPT-6.2 Sol (High)**. Consulted `frontend-design`, `tailwind-design-system`, `find-animation-opportunities`, `improve-animations`, `next-best-practices`, `security-best-practices`, `code-simplification`, `vitest` and `playwright-best-practices`.

- Added an original stadium and player card system, Matchday navigation, a Guardian card builder, an interactive drill studio, a passport provenance timeline, and updated scout, invite and appeal views. Typography uses two same-origin Barlow WOFF2 faces.
- The motion audit kept feedback on press, pitch selection, card tilt, and the drill path. Decorative flag motion runs once, layout stays stable, and reduced motion disables decorative animation and tilt. No 3D runtime or external font host is present.
- The new guardian-only endpoint accepts fictional presets, derives DOB on the server, and creates at most three private profiles per workspace. The API uses same-origin and CSRF checks, rate limiting, fresh authorization and transaction-scoped audit. New cards start without evidence. School and squad actions stay attached to the assigned teacher or eligible voter. Teacher access to protected passport data remains blocked.

Verification passed with a clean lockfile install, lint, typecheck, **61 unit tests**, **27 SQLite integration tests**, **6 Chromium tests**, the standalone production build, and npm audit with zero vulnerabilities. Chromium measured **205,020 bytes** on the initial landing load including both fonts (200.2 KiB of the 250 KiB budget). It also checked 320, 360 and 768 px overflow, same-origin traffic, offline sync, reduced motion, the custom player flow, the teacher action, and A4 printing. Physical-device motion and cross-browser offline behavior remain unverified.

### Obsidian editorial and football scroll experience

- The project owner superseded the visual restriction in Stage 2 §6 for gradients, translucent glass and layered depth. This applies to the visual system. Local assets, synthetic-only handling, strict CSP and accessibility remain release constraints.
- Used `ui-ux-pro-max` for the editorial and unobscured-focus review, `frontend-design` and `tailwind-design-system` for theme and responsive controls, the two animation skills for motion selection and audit, and `security-best-practices` for the client rendering and device-storage review.
- Desktop scroll drives the procedural football, reticle, verification layers and passport scene. Narrow screens and reduced-motion users get all three scenes in normal flow. The header stays in document flow and publishes its measured height for scroll offsets. The simulator uses local Canvas/SVG and retains the existing auth and evidence pathways.
- Addressed the prior Codex review on PR #7. Profile switches retain pending attempts for the same guardian workspace and sync only the active player. Live drill results are tracked by drill so saving another measurement leaves an existing retest visible. [Queue finding](https://github.com/Mannnishh/scoutbharat/pull/7#discussion_r4789150952) · [Trust-display finding](https://github.com/Mannnishh/scoutbharat/pull/7#discussion_r4789150967)
- The landing budget stayed at 250 KiB. Chromium measured 242,534 bytes (236.9 KiB), including both self-hosted fonts. Coverage verifies the desktop beat transitions, static reduced-motion layout, header clearance on signed-in mobile views, and both prior review fixes.

Verification passed lint, typecheck, **61 unit tests**, **27 SQLite integration tests**, **8 Chromium tests**, the standalone production build and npm audit with zero vulnerabilities.

### Stage 6.5A · Accounts, Guest Pass and district trials

Model recorded as **GPT-6.2 Sol (High)**. Persistent credentials, tenant isolation, consent and trial publishing all change who can act on stored data. Used `better-auth-best-practices`, `next-best-practices`, `security-best-practices`, `code-simplification`, `vitest` and `playwright-best-practices`.

- `/join` creates persistent adult accounts on loopback with local SQLite. A single transaction provisions the restricted workspace, Better Auth password hash, membership and any private sample passport and consent. Better Auth manages sign-in and session cookies. The credential routes enforce exact Origin, expiring form CSRF, an 8 KiB JSON cap and atomic network/account rate limits.
- All four player brackets require adult and guardian confirmation for a fictional profile. The sample confirmation permits trial applications and can be withdrawn. Capture and scout sharing stay disabled for these profiles. Real-minor enrollment requires verified guardian consent before data collection. The hosted contest deployment uses guest workspaces and samples.
- `/join` and `/demo` launch Guest Player, Guest Coach and Guest Scout directly into isolated 24-hour workspaces. Public copy identifies sample profiles, listings and calibration evidence.
- `/trials` filters the board by state, bracket and position. Migration `0004_district_trials_and_membership.sql` adds memberships, trials and applications and seeds five clearly marked listings dated 7–27 days after migration. Restricted coach/scout accounts begin pending. Publishing requires trusted operator verification of the account and email, plus verification of the same-workspace academy for scouts. Guest postings are visible only inside the originating workspace.
- One-click applications use the current session's own eligible player profile. A unique trial/profile constraint and a transactional audit event keep retries idempotent. Withdrawal blocks later applications and removes existing applications for the withdrawn scope. List projections and audit events omit credentials, private profile data and request bodies.

The Chromium run caught a first click being lost while the filtered board hydrated. Interactive buttons now wait for hydration, and the board reads saved applications from SQLite after reload.

Verification passed a clean lockfile install, lint, typecheck, **67 unit tests**, **33 SQLite integration tests**, **9 Chromium tests**, the standalone production build and `git diff --check`. `npm run db:generate` reported no schema drift and `npm audit` reported zero vulnerabilities. Chromium measured **242,880 bytes** on the initial landing load and checked the account and trial pages at 320 px.

### Stage 6.5B · Local camera HUD and stadium experience

Model recorded as **GPT-6.2 Sol (High)**. Used `ui-ux-pro-max`, `frontend-design`, `tailwind-design-system`, `find-animation-opportunities`, `improve-animations`, `next-best-practices`, `security-best-practices`, and `playwright-best-practices`.

- Stage 6.5A adds local persistent adult accounts, direct Guest Pass roles, and a district trials board with scoped publishing and consented applications. Stage 6.5B adds a memory-only camera HUD to the guardian guest Drill Arena and gives those workflows a common navigation, footer and editorial visual system.
- Camera practice requires an adult self-confirmation and a separate browser permission. The preview uses a video-only `MediaStream`. A 48 × 27 in-memory sample feeds a motion activity meter eight times per second. The gesture, ball ring and stopwatch assist practice. The live preview has no score, recording, upload or persistence path. Guided Simulation is the separate synthetic benchmark workflow.
- Full-document links into and out of `/capture` apply the destination's permissions policy. Only `/capture` permits same-origin camera access. Microphone and location stay denied. Strict script nonces, `media-src 'none'`, no-referrer and no-store enforce the existing transport boundaries. The app releases camera tracks on mode switch, interruption, tab hide, navigation and guest-session expiry.
- The landing scene uses layered SVG stands, lights, goal netting, touchlines, flags and dugouts with a procedural Canvas football. Four district passports are selectable in the opening view. Below it, scroll separates the verification layers above the practice pitch before the trials and passports links. Decorative motion runs briefly or follows scroll, and reduced motion uses a static layout. Both fonts are served locally.

Verification passed a clean lockfile install, lint, typecheck, **67 unit tests**, **33 SQLite integration tests**, **9 Chromium tests**, and the standalone production build. The npm audit reported zero vulnerabilities. The landing transferred **248,941 bytes** (243.1 KiB), under the retained 250 KiB budget. Browser coverage includes the fake camera and denied-permission paths, zero writes during live preview, ended video tracks after mode switch, width checks from 320 px to desktop, keyboard focus, reduced motion, and grayscale A4 print. Physical webcams and mobile-browser permission prompts remain unverified.

### Stage 6.5B v3 · Three.js stadium from the supplied prototype

Model recorded as **GPT-6.2 Sol (High)**. Used `ui-ux-pro-max`, `frontend-design`, `tailwind-design-system`, `find-animation-opportunities`, `improve-animations`, `next-best-practices`, `security-best-practices`, and `playwright-best-practices`.

- Rebuilt the landing around the five prototype chapters. The stadium includes the original turf JPEG, the stitched match-ball shader, floodlights and the training pitch. The Radar chapter contains the district selectors, animated ratings and the tilt passport. The Trials chapter uses a clipped sticky town track.
- Pinned Three.js and its types to `0.187.0`. The WebGL chunk loads after the main page is ready. The static SVG and Canvas view handles unavailable WebGL and reduced motion. Turf and grain use same-origin files, and Barlow Condensed 800 is bundled locally.
- Applied the prototype colours and condensed typography to the shared shell. The mobile menu starts expanded and can be toggled. Button links on workflow pages use button styling, including the print dossier link. A4 print continues to use grayscale.
- Kept the live camera HUD and Guided Simulation. The camera policy still permits video on `/capture` only. Browser coverage verifies denied permission, video track release and same-origin preview with zero upload writes.
- The strict CSP check caught the framework's inline styles on access-denied 404 screens. A shared stylesheet-based screen now preserves both the generic 404 response and the nonce policy.

Verification passed a clean lockfile install, lint, typecheck, **67 unit tests**, **33 SQLite integration tests**, **10 Chromium tests**, and the standalone production build. The npm audit reported zero vulnerabilities. Browser tests observed no CSP console violations, third-party requests or raw media traffic. The reduced-motion landing transferred **249,913 bytes (244.1 KiB)** against a 250 KiB budget. The WebGL landing with the original turf transferred **488,651 bytes (477.2 KiB)** against a 500 KiB budget. Layout checks covered 320, 360, 768 and desktop widths. Chromium used software WebGL and a fake camera device.
### PR #7 · Partial offline sync review follow-up

- The P2 review of `6878f88` found that both capture sync paths cleared every local score override after any successful upload, even when a later upload was deferred. The remaining drill could then show its stale server score. [Review finding](https://github.com/Mannnishh/scoutbharat/pull/7#discussion_r4798245712)
- After a successful upload, both paths now rebuild `offline_queued` score indicators from the remaining IndexedDB entries for the current workspace and player before refreshing server scores.
- The Chromium capture test queues sprint and agility, uploads the sprint, and returns a retryable 503 for agility. It reproduces the stale agility score on the reviewed code and checks that the pending agility row retains `offline_queued` after the sprint refresh.
- The local Codex configuration identifies **GPT-6.2 Sol (High)**. **GPT-6.2 Sol (Medium)** was requested for this turn, and the effective per-turn effort could not be independently verified.

Verification passed a clean lockfile install, lint, typecheck, **67 unit tests**, **33 SQLite integration tests**, **10 Chromium tests**, and the standalone production build. The npm audit reported zero vulnerabilities.

### PR #7 · Restore queued scores on studio entry

- The P2 review of `9eb8988` found that the capture studio started with an empty score override list and only read IndexedDB after an upload succeeded. Reopening during backoff displayed a stale `review_ready` score. [Review finding](https://github.com/Mannnishh/scoutbharat/pull/7#discussion_r4913481506)
- Studio preparation now checks the current workspace and player's outbox before rendering server scores. Automatic and manual sync reconcile queued drill indicators even after zero uploads. Zero-upload sync preserves connected score overrides for drills without pending attempts. The existing retry schedule and post-upload server refresh still apply.
- Extended the partial-sync regression to reload the studio while agility is waiting for retry. The new assertion failed on `9eb8988`. It checks that agility displays `offline_queued` after reopening and after manual sync, with zero benchmark upload requests during backoff.
- Model and effort verified from the Codex turn metadata as **GPT-6.2 Sol (Medium)**.

Verification passed a clean lockfile install, lint, typecheck, **67 unit tests**, **33 SQLite integration tests**, **10 Chromium tests**, and the standalone production build. The npm audit reported zero vulnerabilities. The new reopen regression and the existing partial-sync, profile-switch, and consent regressions passed.

### PR #7 · Owner-approved Stage 6.5B landing budgets

- Model recorded as **GPT-6.2 Sol (Light)**, verified from the turn metadata (`low` effort).
- The P1 review of `80c9f88` identified a mismatch between the single 250 KiB limit in the repository rules and the automatic WebGL download. The owner approved a **250 KiB** limit for the core/reduced-motion shell and a **500 KiB** limit for the complete WebGL landing, including the shell, local Three.js and [turf texture](../public/textures/turf.jpg). Both paths require zero external CDNs and third-party requests. [P1 review finding](https://github.com/Mannnishh/scoutbharat/pull/7#discussion_r4913700283)
- [AGENTS.md](../AGENTS.md) and the [Stage 6.5B addendum](STAGE_2_PLAN.md#stage-65b-addendum) now define the same budgets as the existing browser checks. The WebGL enhancement continues to load automatically.

Verification passed link checks, `git diff --check`, lint, typecheck, all **10 Chromium tests**, and the standalone production build. Chromium measured **249,976 bytes (244.1 KiB)** for the reduced-motion shell and **488,711 bytes (477.3 KiB)** for the automatic WebGL path, including the turf. The browser suite observed no third-party requests.

### PR #7 review and Stage 7 release

- Codex reviewed `ee41a841cc4bac47afb2a16ae02abfa8232a050a` and reported no major issues. PR #7 merged at `e907fe1ffeaf54eaa7a6ba089fb965977eb413ad`, and Vercel marked that commit deployed. [Exact Codex review receipt](https://github.com/Mannnishh/scoutbharat/pull/7#issuecomment-7700772513) · [Merged PR](https://github.com/Mannnishh/scoutbharat/pull/7)
- **GPT-6.2 Sol (Medium)** was verified from the turn metadata. The work covered live release verification and documentation using `playwright-best-practices` and `security-best-practices`. [Stage 7 release record](STAGE_7_SHIP.md) · [README](../README.md)
- Production HTTP and header checks passed. Five hosted Chromium checks passed across the pinned runs, covering both landing budgets, camera and capture, offline sync, and scouting and trials workflows. Hosted member sign-up remains gated. The previous successful production deployment was verified as a rollback candidate.

### Real stadium GLB and editorial UI overhaul

- **GPT-6.2 Sol · High**, verified from turn metadata. Used the eight requested design, motion, Next.js, security and Playwright skills.
- [Stadium GLB](../public/models/stadium.glb) copied from the owner-supplied Blender export. Before and after are both **2,471,232 bytes (2.36 MiB)**, SHA-256 `fd6f19671c162bc24587a9b50e4da56d9d0d4295ba9628f0468fb92db8843c9f`. The asset contains **24,940 triangles, 15 mesh primitives/draw calls** for a single geometry pass, three embedded 1024 × 1024 JPEG textures (base color, metallic/roughness, and crowd), and the baked `sports-soccer-ballAction` clip. All images meet the requested dimension cap. No external image URIs or glTF extensions were found. The original was retained without texture re-encoding or decoder dependencies. The locally rendered static [WebP poster](../public/images/stadium-poster.webp) is 640 × 496 and 8,504 bytes.
- Auto-centered scene, five camera shots, damped scroll and mouse parallax, animation mixer, local room environment, shadow key, paused off-screen/hidden rendering, reduced-motion and error poster fallback. Embedded images are decoded directly into bitmaps, avoiding blob URL requests under CSP. Only the known public GLB receives a one-day cache policy.
- Consolidated the sticky header, mobile drawer and persona dropdown, replaced glass effects with matte surfaces and structural borders, refined the passport cards, buttons, typography, footer, filters and workflows. Synthetic provenance and A4 print remain intact.
- Chromium transfer measured **253,282 bytes (247.3 KiB)** reduced motion and **1,811,603 bytes (1.73 MiB)** with WebGL and GLB. The 250 KiB shell limit and 3 MiB enhanced limit are asserted. The enhanced ceiling accommodates an uncompressed model transfer. Browser monitoring found zero third-party requests, CSP violations or media uploads.
- Verification passed `npm ci`, lint, typecheck, **67 unit tests**, **33 integration tests**, **11 Chromium tests**, production build, the offline bundle build and `npm audit` (zero vulnerabilities). Chromium checked automatic loading, model cache headers, load failure, static fallback, button/nav link hover decoration, responsive widths, and all existing capture, offline, trial, appeal, scout and dossier flows. Hardware GPU and hosted transfer compression remain unverified.

### PR #9 follow-up · Pitchside scene and editorial hierarchy

- **GPT-6.2 Sol · High**, verified from turn metadata. Used the eight requested project skills and the local *Build 3D Websites – Designed by Russ v3*, chapters 5–7 and 10–13.
- Compared the original Blender GLB (2,471,232 bytes, 24,940 triangles, 43,457 vertices, 15 asset draw calls, three embedded JPEGs) with the refined export (2,602,232 bytes, same triangle/vertex counts, 16 asset draw calls, four JPEGs, required `KHR_lights_punctual` plus emissive floodlight material). Both loaded through the same local renderer and direct embedded bitmap decoder with zero console/shader/CSP errors or third-party origins. The refined grass was visibly textured and the lamp material brighter. At 1440 × 900 using SwiftShader, the first comparison sampled 3.6 versus 1.6 rendered frames/s, and a second comparison with static key shadows and two bounded non-shadowing spots sampled 3.2 versus 2.1 frames/s for the original versus refined. The refined asset was therefore not adopted under the performance gate, and no texture conversion was needed. The final default Chromium also reported SwiftShader and sampled 2.1 frames/s at 1440 × 900 and 7.4 at 390 × 844. The explicit SwiftShader run sampled 1.9 and 6.2 frames/s respectively. These are software-rendering measurements, not physical GPU benchmarks, and 60 fps has not been demonstrated.
- Replaced the orbital turntable with five restrained 38° pitchside camera shots, delta-time damping, mouse-only parallax, and a portrait-specific view. The baked ball is visible in desktop hero/drills; the hero shows the floodlight heads and venue markings. The directional key uses a 1024 shadow map with a static pass, and the renderer runs on requestAnimationFrame without the 30 fps cap. Imported spotlight disposal and the JSON image-count validation support both assets safely.
- Regenerated the [desktop poster](../public/images/stadium-poster.webp) (720 × 450, 7,216 bytes) and added the [portrait poster](../public/images/stadium-poster-mobile.webp) (390 × 844, 7,144 bytes), both captured from the chosen model. The stage now uses a sticky grid layer bounded by the story and an opaque footer. The compact district grid replaces the scrolling marquee, and the sample passport uses one OVR plus a labeled synthetic percentile breakdown. Footer body text is 16 px with a 13.97:1 foreground/background contrast ratio. Chapter links, focus/hover, and unique ID checks preserve access.
- Final Chromium transfer measured 251,104 bytes (245.2 KiB) on mobile and 251,182 bytes (245.3 KiB) on desktop in reduced-motion mode, and 1,809,710 bytes (1.73 MiB) with WebGL. The 250 KiB and 3 MiB budgets both passed.
- Verification passed lint, typecheck, 67 unit, 33 integration, 12 Chromium tests, production/offline build, npm audit (zero vulnerabilities), and git diff --check. All five viewport widths (320, 360, 390, 768, 1440) passed overflow and district-name checks. The existing offline dossier bundle was confirmed to have no content diff. Before/after and model comparison PNGs were captured, visually inspected and kept untracked in `test-results/pr9-review/`. Physical mobile GPU pacing and hosted Vercel compression remain unverified.

### PR #9 follow-up · Animated football framing and interactive districts

- **GPT-6.2 Sol · High**, verified from turn metadata. Consulted the requested frontend, Tailwind, UI/UX, animation, Playwright and security instructions and the local *Build 3D Websites – Designed by Russ v3*, chapters 5–7 and 10–13.
- The original 2,471,232-byte GLB remains intact (24,940 triangles, 15 asset draw calls, three embedded JPEGs). The scene tracks `sports-soccer-ball` in world coordinates on every rendered frame after applying its baked animation. The authored ball is approximately 0.212 m in diameter. Its artistic presentation scale is 3.5× in the hero (approximately 0.743 m equivalent), 3× in drills and trials, 2.6× in radar and 1× in the final wide shot. Scale and the five 38° camera shots are damped across scroll positions. The ball's center is aligned to the actual grass height plus its scaled radius, with a soft contact shadow underneath. This visual scale has no impact on capture or benchmark calibration. The 1440 × 900 hero screenshot shows a ball approximately 228 px tall (25.3% of viewport height), and the 390 × 844 portrait shows approximately 207 px (24.5%). The drills shot also frames the ball above the copy on portrait screens.
- Trials and Radar use translucent directional scrims and individually bounded, high-contrast matte cards. The Imphal, Malappuram, Margao and Gumla tiles link to `/trials?state=MN`, `KL`, `GA` and `JH` respectively, checked against the hub definitions. Hover, keyboard focus and radar buttons share the active district, updating the camera focus, key-light warmth, percentile bars and single passport OVR. Five desktop chapter links display the active scroll position. Reduced motion keeps the same accessible links, selectors and static hero.
- Regenerated [desktop poster](../public/images/stadium-poster.webp) (720 × 450, 8,070 bytes) and [mobile poster](../public/images/stadium-poster-mobile.webp) (390 × 844, 6,098 bytes) from the actual scene. Captured and inspected desktop and mobile hero, drills, trials, selected hub, radar, end, footer and reduced-motion PNGs under ignored `test-results/pr9-motion/after/`; the available prior-head comparison images are under `test-results/pr9-motion/before/`. The footer is solid and clips the stadium. The original GLB, CSP, cache policy, APIs, auth, privacy, consent, trust and offline behavior remain intact.
- Chromium measured **250,914 bytes (245.0 KiB)** for the mobile reduced-motion shell, **252,885 bytes (247.0 KiB)** for desktop reduced motion and **1,812,122 bytes (1.73 MiB)** for the automatic WebGL+GLB path. The existing limits are 256,000 and 3,145,728 bytes respectively. The WebGL measurement uses a 1024 × 768 Chromium viewport and local production transfer compression.
- Verification passed lint, typecheck, **67 unit tests**, **33 integration tests**, **12 Chromium tests**, production/offline build, npm audit (zero vulnerabilities), and git diff --check. The browser suite covers the four district URLs and shared selection, non-opaque chapter backgrounds, chapter rail, footer containment, all five viewport widths, reduced-motion budgets, automatic local GLB loading, and the existing workflows. No third-party origins, media uploads, CSP or WebGL console/shader errors were observed in the successful landing tests. Physical-device GPU performance at 60 fps, hosted transfer compression and a pixel-by-pixel contrast audit over every animation frame remain unverified.

### PR #9 final polish · Colored match ball and consistent twilight

- **GPT-6.2 Sol · Extra High**, verified from turn metadata. Consulted the frontend, Tailwind, UI/UX, motion, Playwright and security guidance for the focused visual changes.
- Restored `matchBallMaterial()` from `e907fe1`, including warm ivory leather, crimson, emerald, navy and gold sweeps, panel seams, pebble grain, turf wear, specular and rim lighting. The pigment swatches are converted from sRGB to linear before shading, and Three.js r187 applies its ACES tone-mapping and output colorspace chunks. Fine grain is attenuated at distance to reduce aliasing. A 48 × 32 sphere (2,976 triangles) replaces the hidden 180-triangle visual mesh while maintaining the original Blender animation's world position and quaternion. Measuring the ball and grass after updating the stage transform fixes a local-versus-world scale discrepancy and retains the existing hero scale and grounded contact shadow. Both light directions are transformed into camera-view space each rendered frame. Geometry and shader disposal is explicit, and the original 2,471,232-byte GLB and its hash remain unchanged.
- Fixed the scene to `#111923` twilight with a stable warm-white `#fff0d6` directional key, restrained cool hemisphere, local room environment and fixed ACES exposure. Hub selection now moves only the camera. One uniform 20% scrim replaces every chapter-dependent backdrop gradient. Small, localized text backings preserve contrast without a viewport-wide change in brightness. Trials copy, district tiles, radar breakdown and the landing passport share the same matte 78%-opaque surface and 8 px radius. The card selection transition no longer changes opacity. The five camera shots, motion fallback, footer boundary, and all synthetic workflows and security policies remain intact.
- Regenerated [desktop poster](../public/images/stadium-poster.webp) (720 × 450, 8,382 bytes) and [mobile poster](../public/images/stadium-poster-mobile.webp) (390 × 844, 6,260 bytes). Captured and inspected seven views per device (hero, drills, trials, radar, end, footer and reduced motion) at 1440 × 900 and 390 × 844. Proof is ignored by Git under `test-results/pr9-final/`. The hero ball occupies about 228 px (25.3%) on desktop and 207 px (24.5%) on mobile. Screenshot sampling compared actual text colors against the rendered pixels behind visible text ranges with the text temporarily hidden. All sampled chapter and footer text passed 4.5:1, with minimum ratios of 5.82:1 desktop and 6.45:1 mobile. Reduced-motion hero minimums were 8.93:1 and 10.98:1 respectively. The muted passport metadata also exceeds 4.5:1 on the shared translucent panel even when composited over pure white. The screenshot samples do not cover every possible animated frame. Both live screenshot sessions observed zero console/page errors and only the local origin.
- Final local Chromium transfers were **250,995 bytes (245.1 KiB)** for mobile reduced motion, **253,115 bytes (247.2 KiB)** for desktop reduced motion and **1,814,022 bytes (1.73 MiB)** for automatic WebGL plus the GLB. Both reduced-motion paths pass 256,000 bytes and the enhanced path passes 3,145,728 bytes. The enhanced measurement uses a 1024 × 768 viewport and the production server's local transfer compression.
- Lint, typecheck, **67 unit tests**, **33 integration tests**, **12 Chromium tests**, production/offline build, npm audit (zero vulnerabilities), and git diff --check passed. The WebGL test verifies that the uniform scrim and transparent chapter backgrounds stay identical across all five chapters, including after hub selection, the shared panel styles and conservative WCAG contrast at mobile and desktop widths, zero viewport overflow, footer containment and zero console/shader/CSP errors or third-party requests. Physical-device performance at 60 fps and hosted Vercel compression remain unverified. No package installation or manual deployment was performed.

### PR #9 realism polish · Seam relief, turf and tactile ball bounce

- **GPT-6.2 Sol · High**, verified from turn metadata. Adapted only the three requested visual ideas from the owner-supplied reference patch to the existing GLB renderer. The shader adds derivative-driven groove relief, stitched thread dashes, world-down turf bounce light and two reflection-based clear-coat glints while retaining the existing Three.js r187 output color-space and ACES tone-mapping chunks.
- The GLB's center marking rises 18 mm above its grass surface. The contact shadow now sits 21 mm above the turf in model metres, uses dark feathered alpha and retains depth testing with depth writes disabled. Close-up captures show the previous light fringe removed, with the pitch mark remaining visible away from the contact area.
- The deterministic grass patch uses one instanced draw call, 1,800 desktop or 600 mobile three-sided open cones (5,400 or 1,800 triangles), 4 cm nominal blade height and colors matched to the turf. The patch is positioned in the GLB's normalized world coordinates. No extra textures or network assets are required. Unlike the original reference, the instance buffers, geometry and material are explicitly disposed, and responsive resizing updates the instance count without reallocating the mesh.
- A primary pointer press on open pitch launches a gravity-driven visual bounce with restitution 0.55, accurate impact speed and a fading contact shadow. The camera remains anchored to the grounded Blender animation. Portrait bounce height is capped to retain clearance below the header. Controls and navigation are excluded; reduced motion, hidden and offscreen states skip the interaction. The listener is released with the renderer. No application data or trust calculations participate in the animation.
- Regenerated [desktop poster](../public/images/stadium-poster.webp) (9,004 bytes) and [mobile poster](../public/images/stadium-poster-mobile.webp) (6,562 bytes). The ignored proof folder `test-results/pr9-realism/` includes the desktop and mobile hero, close-up, bounce and full chapter screenshots. Chromium observed the 600- and 1,800-instance draws on their respective widths. A separate portrait touchscreen run confirmed the final shorter bounce started, stayed within the hero framing and settled. Local transfers were **251,306 bytes** mobile reduced motion, **253,744 bytes** desktop reduced motion and **1,816,347 bytes** WebGL+GLB. Both approved 250 KiB / 3 MiB budgets passed.
- Verification passed lint, typecheck, **67 unit tests**, **33 integration tests**, **12 Chromium tests**, production/offline build, npm audit (zero vulnerabilities) and git diff --check. The WebGL regression checks the actual instanced draw count after resizing, a control pointer press that does not kick, an open-pitch press that starts and settles a bounce, the existing responsive and fallback behavior, and zero console/shader/CSP errors or third-party requests. Physical-device GPU performance at 60 fps and hosted Vercel compression remain unverified.

### PR #10 · Device-only drill practice and sample scout previews

- **GPT-6.2 Sol · High**, verified from turn metadata. Consulted the requested frontend, UI/UX, motion, Next.js, security, Vitest and Playwright guidance. The signed-out Drill Arena now opens a working local practice timer with a measured `performance.now()` stopwatch, cumulative and per-lap splits, and a fixed 30-second manual wall-pass counter with count undo. Space and Enter shortcuts respect focused controls. The comparison bracket is a synthetic reference selection; no date of birth or age is collected. Percentiles are calculated using the existing `percentile()` anchors and rounded for display.
- The adult-only live camera reuses the 48 × 27 in-memory luminance-delta meter. The optional motion gate is off by default, offers three thresholds, waits through a three-second arming period, requires a new upward crossing and a one-second cooldown before stopping on a second crossing. Wall passes use the live activity indicator and manual counting. The camera is released on navigation, visibility loss, expiry, mode switch or disconnection. The gate is experimental and does not perform AI ball tracking, distance calibration or referee verification. Its timing is limited by manual setup and the approximately 8 Hz activity samples.
- The session log, clipboard summary and clear action use React memory only. Every entry carries `Self-timed (device only · not scout-verified)` and the synthetic comparison heading. There is no persistence, benchmark submission or trust-tier assignment. Mode switches preserve completed attempts in the same practice session; workspace/profile changes, expiry and restored history pages clear the scope. Existing guided simulation remains available in the eligible guardian workspace.
- Signed-out and non-scout visitors see the four existing illustrative stadium profiles through shared fixture constants and local bracket, position and district filters. No private profile data or private API calls are needed for this preview. The verified Scout Radar, its consent filtering and trial workflows use the existing server path.
- Final verification passed lint, typecheck, **70 unit tests**, **33 integration tests**, **15 Chromium tests**, standalone production build, npm audit (zero vulnerabilities) and git diff --check. Three added browser journeys cover signed-out measured stopwatch and counted wall-pass attempts (using an injected monotonic clock), real percentile calculations, clipboard copy/clear, responsive layout and button styling, zero benchmark writes or browser storage changes, exact sample filters without private API requests, and the optional motion gate using a fake camera and controlled luminance samples. Existing guardian camera, offline, scout, trial, appeal and print tests passed. Tested widths are 320, 360, 768 and 1440 px. The local landing remained within its approved limits: 251,356 bytes mobile reduced motion, 253,799 bytes desktop reduced motion and 1,816,400 bytes WebGL + GLB. Physical phone camera motion sensitivity, hardware timing and other browser engines remain unverified.

### PR #10 follow-up · Session-aware navigation and workspace polish

- **GPT-6.2 Sol · High**, verified from turn metadata. Consulted the requested frontend, Tailwind, UI/UX, Playwright and security guidance.
- Addressed all seven live-audit findings on `12846d0`: (1) the header shows the signed-in member's name with ellipsis and an accessible role label, and hides Guest Pass for either session type; (2) the landing resolves the current session on the server and shows the corresponding welcome and entry actions, passing only minimal display state into the stadium component; (3) the member account has a balanced details and Quick Actions layout, with a separate workspace-management callout for guests; (4) fixture, dugout, practice, filter and workflow panels share matte surfaces and spacing, the capture passport action sits with its page title, and the demo builder columns align; (5) verified scout filters and passport/dossier actions use 44 px controls; (6) passport actions and the signed-out trials callout use consistent buttons; (7) sample trial listing badges stay on one line independently of the title.
- The existing session resolvers and authenticated no-store response policy protect personalized copy. The change uses existing navigation and workflows; no API, database schema, auth internals, consent, trust or offline sync logic changed. The generated offline dossier bundle has no normalized content diff.
- Captured and visually inspected local production-build screenshots with isolated sample accounts at 1440 × 900 and 390 × 844. The ignored `test-results/pr10-polish/` folder contains the requested member join/home, signed-out join/demo/trials, verified scout and guardian capture/passport views, plus focused trial badges, scout actions and demo builder views. The responsive browser assertions cover 320, 360, 390, 768 and 1440 px, including no horizontal overflow or underlined action links, verified scout control heights, and a single-line sample listing badge. Member sign-out restores the signed-out landing and removes personalization.
- Verification passed lint, typecheck, **70 unit tests**, **33 integration tests**, **16 Chromium tests**, the standalone production build (including the existing offline build), npm audit (zero vulnerabilities), and git diff --check. Local Chromium measured **251,953 bytes** mobile reduced motion, **254,393 bytes** desktop reduced motion and **1,817,007 bytes** WebGL + GLB, within the approved 256,000-byte and 3,145,728-byte limits. The existing WebGL, capture, offline, scout, invitation, appeal and print regressions passed. Hosted transfer and physical-device behavior remain unverified.

### PR #11 · Logo and hosted account entry

- **GPT-6.2 Sol · Medium**, verified from turn metadata (Light was requested). Copied the prepared local assets unchanged: [logo mark](../public/images/logo-mark.webp) 4,480 bytes, [app icon](../src/app/icon.png) 7,647 bytes and [Apple icon](../src/app/apple-icon.png) 43,229 bytes. The full logo was omitted.
- The header uses a 32 × 32 decorative mark inside its existing 44 px home link. The existing server capability check selects `Open Guest Pass` → `/demo` when member accounts are disabled, removing the duplicate guest link. Local member-enabled navigation and existing guest/member sessions retain their behavior. A local production-server request with `VERCEL=1` returned 200 and confirmed the hosted account label, destination and absence of the duplicate guest link without reaching a remote database.
- Initial reduced-motion transfers exceeded 250 KiB (257,594 bytes mobile, 260,042 desktop). Applied the owner-approved 260 KiB ceiling in AGENTS.md and the two browser assertions. Final Chromium measurements: **257,585 bytes mobile**, **260,044 bytes desktop** (both below 266,240 bytes), and **1,822,648 bytes WebGL + GLB** (below 3,145,728 bytes).
- Lint, typecheck, 70 unit tests, 16 Chromium tests, production build and git diff --check passed. The landing regression verifies the local logo request; existing responsive, session, offline and WebGL paths passed. No auth internals, database schema, API or generated offline dossier content changed.

### PR #12 · Stage 8 automation and judge walkthrough

- **GPT-6.2 Sol · Medium**, verified from turn metadata. The [Stage 8 notes](STAGE_8_AUTOMATE.md) cover read-only evidence verification, pull-request CI and weekly checks. The [README](../README.md) now links the walkthrough, limitations and PR ledger.
- The existing crest asset renders at **48 × 48 px** on desktop and **40 × 40 px** at or below 58rem, with no new image bytes. Chromium checked a 44 px minimum home target, aligned navigation and zero overflow at 320, 360, 390, 768 and 1440 px. Local landing transfers were 257,600 bytes mobile and 260,042 bytes desktop with reduced motion, and 1,822,649 bytes with WebGL and the GLB.
- Local checks passed evidence verification, lint, typecheck, **70 unit**, **33 integration** and **16 Chromium** tests, production build, high-severity npm audit (zero vulnerabilities) and git diff --check. A disposable negative fixture failed as expected for missing documents, broken links, sample credential and PII patterns, and altered CSP and camera declarations. GitHub-hosted execution follows the PR events. Deployment and physical-device checks remain manual.
