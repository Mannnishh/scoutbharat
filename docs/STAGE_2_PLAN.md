# ScoutBharat · Stage 2 Plan

## 1. Scope and operating modes

Stage 1 is signed off. This plan supersedes its pilot proposals where the sign-off changed them. Ship a public contest demo with strictly synthetic profiles and benchmark fixtures. Keep actual minor profiles behind verified guardian and scout relationships in a future, separately approved mode. Raw video stays on-device in every mode. Drop Gemini and external LLMs entirely. Use Next.js App Router, strict TypeScript, Tailwind v4, Better Auth, Drizzle ORM and LibSQL/SQLite.

| Mode | Data and access | Infrastructure |
|---|---|---|
| Local dev and test | Seeded synthetic records and test accounts. Real-camera experiments, if enabled for consenting adults, stay on-device and remain outside the demo flow. | Local ignored SQLite file via LibSQL. Create and migrate automatically through the local setup command. Isolate each test worker database. |
| Public contest demo | Public fixture pages plus an optional authenticated sandbox. Allocate a short-lived synthetic workspace per visitor, with fixed seeded guardian, teacher and scout personas scoped to that workspace. Admin and account signup stay unavailable publicly. Use labelled simulated captures. No real profile/contact/DOB intake or live camera permissions on this deployment. | Vercel Hobby and isolated Turso Free database only if eligible and within quota. Set fixed app limits, enable no paid fallback, and degrade to read-only fixtures if provisioning or writes are unavailable. |
| Real pilot | Disabled in the contest release. Future verified adult onboarding, consent before capture, verified-scout-only discovery, guardian-mediated trial invites, staffed appeal/safeguarding process. | Requires separate approval for provider terms, consent and safeguarding, and a validated field protocol. |

For Stage 3, pin compatible supported dependency versions, lock them and verify adapter-generated auth columns against the checked-in migrations. Use the same migrations against local SQLite and Turso. Use Vercel's included hostname. Neither provider eligibility nor live quota behaviour was exercised in Stage 2. [Better Auth Drizzle adapter](https://better-auth.com/docs/adapters/drizzle) · [Drizzle SQLite drivers](https://orm.drizzle.team/docs/sqlite/get-started-sqlite) · [Turso pricing](https://turso.tech/pricing) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)

## 2. System architecture and planned file tree

Server Components render landing, passport, Scout Radar and print views by calling the server-only data access layer directly. Server Components are the default. Client components handle capture, worker messages, offline storage, filters and print invocation. Pass explicit JSON projections over the server/client boundary. Await App Router request APIs. Node.js route handlers serve the contracts below and reuse the same authorization and transaction layer. Never import auth configuration, Drizzle, provider credentials or domain audit writers into a browser module. Keep router proxy limited to CSP and request metadata, with authorization at every data entry point. Protected responses and HTML use private, no-store caching.

```text
src/
  app/
    layout.tsx, globals.css
    (public)/page.tsx, demo/page.tsx
    (workspace)/capture/page.tsx
    (workspace)/passports/[id]/page.tsx
    (workspace)/scout/page.tsx
    (workspace)/invites/page.tsx, appeals/page.tsx
    (workspace)/dossiers/[id]/print/page.tsx
    api/auth/[...all]/route.ts
    api/v1/                             route handlers from §4
    manifest.ts
  components/                           mobile layouts, filters, SVG radar, print
  features/capture/                     browser camera, quality UI, analysis worker
  features/offline/                     IndexedDB outbox, foreground sync, local deletion
  domain/                               pure percentiles, trust transitions, dossier rules
  contracts/                            shared Zod schemas, DTOs, error codes
  server/auth/                          Better Auth, roles, session and workspace checks
  server/data/                          scoped queries, transaction services, audit, quotas
  db/schema/                            generated auth and application tables
  proxy.ts                              document CSP nonce and headers
public/
  sw.js                                 versioned public assets and offline route
  offline/                              minimal offline shell and local entry point
  models/                               pinned local WASM and MediaPipe model assets
drizzle/                                SQL migrations and snapshots
tests/unit/, tests/integration/, tests/e2e/
```

**Capture and queue.** The on-device worker estimates pose landmarks, derives a separate ball centroid/diameter track and computes scale, timing and liveness summaries with a fixed camera. MediaPipe Pose estimates body joints. It supplies neither ball detection nor trusted camera input. Start with marker-assisted calibration and a separately validated ball tracker. Use a synthetic sequence in the contest and stop camera tracks when leaving local capture. Store raw clips only in ephemeral local memory by default, with optional device-only retention up to seven days in a future pilot. Clip data never enters request bodies, outbox records, Cache Storage, export, telemetry or crash reports.

After initial setup, a versioned offline shell can run practice, synthetic capture, percentiles and dossier generation. IndexedDB has a versioned `outbox` keyed by mutation UUID, indexed by workspace/account and next attempt time. An entry holds compact metadata only, protocol version, scope, consent version, measurement summary, creation time, retry counter and state. Limit to 20 entries and seven days per account. Persist before displaying “Saved on this device.” Flush in the foreground on launch, reconnect or “Sync now” after re-authentication and server consent recheck. Retry transient failures with bounded exponential backoff and jitter, respecting `Retry-After`. A session failure pauses until sign-in. Revoked consent, stale protocol or invalid payload stops retries and shows a safe remediation. Cross-tab retries are safe through server idempotency. Clear scoped content on logout or scope change, do not restore a logged-out profile from browser cache, and explain storage eviction. Cache only the public shell, static assets and pinned models. Serve the dedicated offline shell rather than cached authenticated navigation HTML.

**Tactical Scout Dossier Engine.** Pure TypeScript maps `engineVersion`, `referenceVersion`, bracket, position, and three drill inputs (each a nullable percentile and its trust tier) into ordered observations, limitations, suggested in-person checks and radar values. No IDs, name, DOB, geography, free text, raw footage, timestamps, network, clock or random inputs. Missing or flagged metrics get “Retest before interpretation.” For usable metrics, rule bins are ≥75 relative strength, ≥40 and <75 typical range, and <40 development observation. Fixed order is acceleration, change of direction, first touch. Positions choose a static list of trial checks, such as keeper footwork and distribution, without inferring match level or retention recommendations from drill results. Version the rules and use an explicit template dictionary. Render any authorized identity display outside the engine. Offline and server runs must produce equal outputs from the same inputs. No automatic selection or rejection.

**Headers.** For online pages, use a per-request nonce with Next.js dynamic rendering. Enforce `default-src 'self'`, nonce-based `script-src` with strict-dynamic and same-origin compatibility, `style-src 'self'` with nonce only where required, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, and same-origin connect, font, image and worker sources. The separate offline shell uses a static external-script policy compatible with cached assets. Its worker may need a narrowly scoped `wasm-unsafe-eval` policy after a browser spike. Keep generic `unsafe-eval` and executable inline scripts out of production. Send `nosniff`, `Referrer-Policy: no-referrer`, HTTPS/HSTS after host validation, and deny microphone, camera and geolocation on the contest deployment. A local camera route can allow self camera only. Use no third-party analytics, font calls, auth callbacks to untrusted origins or user-controlled redirects. [Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy) · [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web)

## 3. Drizzle + LibSQL schema

Physical names are below. All application IDs are opaque UUIDs stored as TEXT. Auth IDs follow the pinned adapter and use text. Dates of birth are ISO calendar dates. Other times are integer UTC epoch milliseconds. Columns are required unless marked nullable. Use SQLite CHECK constraints for enums and ranges, foreign keys and unique indexes. Use transactional scope validation for multi-table relationships and scoped composite keys where practical. Hash secret challenges and session-scoped invitation/demo credentials with the appropriate digest or password hash. Keep required protected identity fields out of public DTOs.

| Table | Columns and invariants |
|---|---|
| `users` | Better Auth user model. `id` PK, `name`, unique `email`, `email_verified`, nullable `image`, `created_at`, `updated_at`. Fixed app additions `role`, `workspace_id` FK, nullable `academy_id` FK and `school_udise_code`, `verification_state` (pending/verified/revoked), nullable `verified_at`. Role enum matches §4. Auth client cannot set app additions. A verified adult scout must have an academy. Use synthetic aliases under a reserved domain in the contest. |
| `sessions` | Better Auth session model. `id` PK, unique `token`, `user_id` FK, `expires_at`, `created_at`, `updated_at`, nullable `ip_address` and `user_agent`. Disable optional profile/device logging wherever the pinned adapter supports it and protect short-lived session storage. Cascade on user removal. |
| `accounts` | Better Auth account model. `id` PK, `user_id` FK, `provider_id`, `account_id`, nullable `password`, `access_token`, `refresh_token`, `id_token`, `access_token_expires_at`, `refresh_token_expires_at` and `scope`, plus `created_at`, `updated_at`. Unique provider/account pair. No OAuth provider in contest. Cascade on user removal. |
| `verifications` | Better Auth verification model. `id` PK, `identifier` indexed, `value`, `expires_at`, `created_at`, `updated_at`. Use adapter version's generated nullability. Expire entries promptly. |
| `auth_rate_limits` | Generated Better Auth database limiter mapped to physical name. `id` PK, unique `key`, `count`, `last_request`. Reconcile generated names/nullability when pinning. |
| `player_profiles` | `id` PK, `workspace_id` FK, `guardian_user_id` FK, `initials`, `dob`, `state_code`, nullable `district_code`, `position` (GK/DEF/MID/FWD), `visibility` (private/scouts), `created_at`, `updated_at`, nullable `removed_at`. Index workspace, visibility and region. Only synthetic DOBs in contest. DOB and guardian link immutable through normal API calls. Future correction is adjudicated separately with minimized audit. |
| `drill_benchmarks` | `id` PK, `profile_id` FK, `actor_user_id` FK, `mutation_id`, `payload_digest`, `drill` (sprint20/illinois/wall_pass), `raw_value` (ms or integer hits), `age_band`, `position_snapshot`, `protocol_version`, `reference_version`, `consent_version`, `percentile` nullable, `tier`, nullable `challenge_id` unique FK, nullable `supersedes_id` unique self-FK, `quality_flags_json`, `summary_json`, `created_at`, nullable `reviewed_at`. Unique actor/mutation and index profile/drill/creation. Mutations do not overwrite measured values. Scoped guardian/admin workflow can supersede an attempt using a fresh capture. |
| `endorsements` | `id` PK, `profile_id` FK, nullable `benchmark_id` FK, nullable `attester_user_id` FK, nullable `squad_id` FK, `pathway` (school/squad/solo), `state` (pending/active/suspended/revoked), `claim_code`, `grade_consistency` nullable (match/mismatch/unavailable), `created_at`, nullable `decided_at`. Pathway checks restrict linked issuer/squad fields. Unique active claim per profile, issuer and claim target using explicit non-null key or partial indexes. A solo record represents provenance only. |
| `squad_confirmations` | `id` PK, `endorsement_id` FK, `voter_profile_id` FK, `guardian_user_id` FK, `decision` (affirm/decline), `created_at`. Unique endorsement/voter. Transaction checks active guardian consent, roster membership and eligibility. Vote counts and identities stay private. |
| `trial_invites` | `id` PK, `profile_id` FK, `academy_id` FK, `scout_user_id` FK, `status` (sent/accepted/declined/withdrawn/expired/completed), `venue_code`, `slot_at`, `expires_at`, nullable `outcome_code`, nullable `discrepancy_code`, `created_at`, `updated_at`. Unique active invite per academy/profile via partial index. Index academy/status and profile/status. No direct messaging, open-text venue or contact fields in contest. |
| `audit_logs` | `id` PK, `workspace_id` FK, nullable `actor_user_id` with SET NULL, `event_code`, `target_kind`, opaque nullable `target_id`, `outcome_code`, `request_id`, `created_at`. Index workspace/time and target/time. Append events with writes. No request payloads, face data, school grade, clips, secrets or DOB. Scheduled retention can purge entries. |
| `appeals` | `id` PK, `profile_id` FK, `opened_by` FK, one of nullable `benchmark_id` or `endorsement_id` FK, `reason_code`, `status` (open/in_review/upheld/denied/withdrawn), nullable `reviewer_user_id` FK, nullable `resolution_code`, `created_at`, nullable `resolved_at`. CHECK exactly one target. Partial unique index for one active appeal per target. Review requires independent actor. |

The following supporting tables avoid encoding authorization, counters or repeated relationships in JSON:

| Table | Columns and constraints |
|---|---|
| `workspaces`, `academies` | Workspace `id` PK, `mode` (synthetic/restricted), `created_at`, nullable `expires_at`. Academy `id` PK, `workspace_id` FK, `display_name`, `verification_state`, nullable `verified_at`. Public runtime accepts synthetic workspaces only. |
| `guardian_consents` | PK `id`, `profile_id` FK, `guardian_user_id` FK, `version`, `notice_version`, `method_code`, boolean `capture_allowed` and `scout_share_allowed`, `granted_at`, nullable `revoked_at`. Unique profile/version. Revoke old consent and record new history transactionally. No ID scan or identity token payload. |
| `squads`, `squad_members` | Squad `id` PK, `workspace_id` FK, `coach_user_id` FK, `created_at`. Member composite PK squad/profile, `joined_at`, nullable `left_at`. A confirming roster needs 12 eligible consented players and two-thirds affirmative among eligible votes, with the subject and conflicts excluded for individual claims. |
| `capture_challenges` | `id` PK, `profile_id` and `issued_to` FKs, `drill`, `protocol_version`, `gesture_codes_json`, unique `nonce_digest`, `expires_at`, nullable `consumed_at`. Consume once with submission transaction. |
| `api_rate_limits`, `mutation_receipts` | Counters keyed by HMAC scope/bucket, with `window_start`, `count`, `expires_at`, updated atomically. Receipts composite PK actor/operation/mutation UUID with `payload_digest`, `resource_id`, `expires_at`. Keep attempt uniqueness beyond receipt expiration. |

Use scope checks even when SQLite has FKs. Cascade scoped workspace expiry and profile erasure to evidence, invitations and dependent votes after approved retention rules. Preserve only de-identified retained audit events. Claim, vote, invite, challenge and appeal transitions use guarded updates in the same transaction as audit entries.

## 4. API contracts, RBAC and abuse controls

Short role names in the table mean G = `player_guardian`, C = `coach_teacher`, S = `verified_scout`, A = `admin`. Better Auth supplies identity. A server policy resolves current role, verification, workspace, relationships and resource status on each request. Session role claims and client selectors confer no access by themselves. In contest, public reads only serve immutable seeded examples or a caller's isolated synthetic workspace. Routine admin never browses child records and contest admin is available only in local test/dev. Future real-pilot guardian verification and correction have no public routes in the contest.

**Validation and errors.** Use strict Zod objects that reject unknown keys. Validate UUIDs, finite bounded numbers and ISO timestamp strings with timezone, cap all array lengths, and constrain enums and region/venue identifiers to versioned allowlists. JSON max 32 KiB enforced before parsing, auth bodies 8 KiB. Reject multipart, media MIME types and binary bodies with 415 even when headers claim a drill operation. Never accept files, media URLs, free-text notes, DOB, contacts, raw location or secrets via application APIs. Role/score/state fields appear in responses or in narrowly typed commands only. Lists default to 20, max 50, with opaque cursor ≤256 characters bound to scope and filters. Sensitive mutations require exact Origin, CSRF token bound to the session, JSON and the allowed method. Use random UUID `Idempotency-Key` on retryable mutations. Equal payload replay returns the prior scoped result after a fresh authorization/consent check. Reusing a key for a different payload returns 409.

Use stable JSON `{ data, nextCursor? }` or `{ error: { code, requestId } }`. Use 400 malformed shape, 401 missing session, 403 invalid role/origin, 404 unknown or inaccessible object, 409 invalid transition/conflicting replay, 410 expired authorized challenge, 413 over size, 415 unsupported content type, 422 unsupported protocol or invalid measurement, 429 throttled with Retry-After and 503 transient unavailability. Use 201 for creation and 200 for an update/read. Apply private no-store. Route handlers return safe DTOs and redact error detail.

| Method and path | Strict input / returned data | Role, authorization and audit |
|---|---|---|
| GET/POST `/api/auth/[...all]` | Better Auth built-in session, sign-in, sign-out and local health contract per pinned version. Limit exposed operations with signup and unused provider paths disabled. | Auth library handles session/CSRF. Database limiter, exact trusted origins and generic errors. Redact auth details. |
| POST `/api/v1/demo/session` | Empty object, then create a synthetic workspace, fixed persona accounts and guardian session. Response contains scope and available persona labels. | Public demo only, exact-origin request, rate limited by HMAC network bucket and global quota. Audit workspace creation. |
| POST `/api/v1/demo/persona` | `persona` enum guardian/teacher/scout. Server derives only the seeded account within the current synthetic workspace, rotates Better Auth session and invalidates old one. | Existing synthetic session only. Reject elevated roles and cross-workspace selectors. CSRF protected and audited. |
| GET `/api/v1/scout/players` | Optional band, position, state, district, drill, percentile floor 0–100 and tier enums plus bounded paging. Return initials, bracket, region, position and metric/tier summaries for authorized candidates. | Verified S in same workspace, current sharing consent and verified affiliated academy. Audit scoped scout search without raw query values. |
| GET `/api/v1/players/{id}` | Opaque profile ID. Return role-scoped passport projection. The public synthetic fixture view is separate. | G linked to this profile or verified S with current visibility/consent. School/squad context is supplied through fixed synthetic scenarios in contest. Audit scout detail reads. |
| POST `/api/v1/players/{id}/consent` | `action` (share/unshare/withdraw), `expectedVersion` positive int. Contest updates synthetic permissions only. Return consent version and effective visibility. | Linked G. Revoke visibility immediately and prevent new invites or sync writes after withdrawal. Audit and invalidate scope on reconnect. |
| POST `/api/v1/players/{id}/challenges` | `drill` enum and supported `protocolVersion`. Return challenge ID, opaque nonce, two safe gesture codes and expiry. | Linked G with current capture consent. Audit issuance; expire within five minutes. |
| POST `/api/v1/players/{id}/benchmarks` | `drill`, `protocolVersion`, `consentVersion`, `rawValue` integer (sprint 1,000–30,000 ms, Illinois 5,000–120,000 ms, wall pass 0–20), `captureMode` (online/offline), strict `qualitySummary` with bounded scalar calibration/timing summaries and enum quality outcomes, optional `supersedesId`. Online requires challenge ID and nonce, offline forbids both. Return ID, server-derived band, percentile, tier and safe flags. | Linked G, scoped to profile and active capture consent. Require key, consume fresh challenge if applicable, validate measurement/quality, recompute grade and tier server-side. Audit creation or retest. |
| POST `/api/v1/players/{id}/endorsements` | Discriminated union school (benchmark ID and grade consistency), squad (squad ID and optional benchmark ID), solo (benchmark ID). No imported score. Return ID and state. | Verified C limited to seeded institutional assignment or scoped squad, linked G for solo. Validate profile/benchmark binding and conflicts. Audit. |
| POST `/api/v1/endorsements/{id}/confirmations` | `voterProfileId`, `decision` enum. Return acknowledgement only. | G for an eligible voter, with active matching roster and consent. Single vote. Update quorum and audit in one transaction. |
| GET/POST `/api/v1/trial-invites` | GET scoped page. POST profile ID, seeded venue code and future slot ≤30 days out. Derive expiry, issuer and academy. Return restricted invite DTO. | G sees invitations for linked profiles. S sees invites from their academy and creates only for a visible/consented profile. Audit list access, creation and rate-limit decision. |
| PATCH `/api/v1/trial-invites/{id}` | Discriminated action accept/decline/withdraw/complete. Complete takes fixed outcome and optional discrepancy code. Guard expected current state, slot and expiry. | Linked G accepts or declines a live invite. Authorized S of issuing academy withdraws a sent invite or records completion after an accepted slot. Audit transitions. Recheck consent and redact trial details appropriately. |
| PATCH `/api/v1/admin/endorsements/{id}` | `action` (suspend/reinstate/revoke), `reason` (corroborated_discrepancy/appeal_decision/role_revoked), and optional scoped supporting invite or appeal ID, required by reason. | Enabled only for independent A in local contest test/dev. Trial feedback opens a review signal. Confirmed provenance issues can change the endorsement's state without changing the player's percentile or alternate pathways. Audit decision and expose a safe reason to the linked G. |
| PATCH `/api/v1/admin/benchmarks/{id}` | `action` (flag/restore), fixed reason and matching completed invite or upheld appeal ID. | Enabled only for independent A in local contest test/dev. Guard prior tier, target linkage and any decision conflict. Preserve raw score and audit. |
| GET/POST `/api/v1/appeals` | GET scoped page. POST profile ID, one benchmark or endorsement ID and fixed reason (capture_quality/verification_error/endorsement_error). | Linked G for own flagged/disputed resource. A queue only where enabled. Audit opening and administrative access. |
| PATCH `/api/v1/appeals/{id}` | Discriminated action begin/uphold/deny/withdraw with predefined resolution on decisions. | Independent authorized A handles review and gives retest or corrected verdict. Linked G can withdraw an open appeal. Audit every transition and do not suppress base participation after denial. |

Use default quotas per subject and tighter sensitive-flow limits. Proposed ceilings are auth 5 login attempts per 15 minutes per account/network, session provisioning 5/hour per network plus 100/day globally, challenges 6/10 minutes per profile, attempts 20/day per profile, votes and endorsements 20/hour per user, scout reads 60/min per user and invites 10/day per academy. Use atomic DB windows, bounded bucket retention, endpoint allowances for shared connections, and paginated indexed reads. Workspace TTL is 24 hours, enforced on access with bounded cleanup. For contest persona switching, use an isolated server-side auth flow with generated credentials, never return credentials, and keep direct sign-in for seeded or local accounts scoped by server policies. Revalidate cookies and stored roles on all protected mutations. Do not trust client-supplied IP headers. Review controls against OWASP Web/API risks with test fixtures. [Better Auth security](https://better-auth.com/docs/reference/security) · [Better Auth rate limiting](https://better-auth.com/docs/concepts/rate-limit) · [OWASP Web Top 10](https://top10.owasp.org/) · [OWASP API Top 10](https://api-security.owasp.org/editions/2023/en/0x00-header/)

## 5. Anti-tamper and percentile math

### Initial Synthetic Calibration References

Compute completed years at a versioned competition cutoff in India local date: cutoff year minus birth year minus one if cutoff month/day precedes birth month/day. Use a March 1 anniversary for a leap-day birth in nonleap years for this demo rule. U-13 covers 12, U-15 covers 13–14, U-17 covers 15–16 and U-19 covers 17 within the contest's 12–17 eligibility. Use the row for the resulting bracket, with the same distribution for GK, DEF, MID and FWD. Do not interpolate between brackets or infer position-specific performance from shared anchors.

| Band | Positions | Sprint seconds P10/P50/P90 | Illinois seconds P10/P50/P90 | Wall hits P10/P50/P90 |
|---|---|---|---|---|
| U-13 | GK, DEF, MID, FWD | 4.5 / 4.0 / 3.5 | 22.0 / 19.5 / 17.0 | 4 / 9 / 14 |
| U-15 | GK, DEF, MID, FWD | 4.2 / 3.7 / 3.3 | 21.0 / 18.5 / 16.5 | 5 / 11 / 16 |
| U-17 | GK, DEF, MID, FWD | 3.9 / 3.5 / 3.1 | 20.0 / 17.5 / 16.0 | 6 / 12 / 17 |
| U-19 | GK, DEF, MID, FWD | 3.8 / 3.4 / 3.0 | 19.5 / 17.0 / 15.5 | 7 / 13 / 18 |

Mark every rendered age/position percentile reference with the heading above. These figures are fixture anchors. Convert timed anchors to integer milliseconds and change their sign so increasing `x` always means better performance. For wall pass use hits directly. With ordered anchors `x1 < x2 < x3` at `p = 10, 50, 90`, choose the surrounding pair `i,i+1` and compute `p = p_i + (p_(i+1) − p_i)(x − x_i)/(x_(i+1) − x_i)`. Saturate outside endpoints at 10 or 90 and round half up only for display. For example, U-15 sprint 3.5 s yields P70. Keep versioned unrounded values or exact rational inputs for rule boundaries and sorting. Missing measurements yield null. Cohorts, distances, scoring or tolerances changed after validation get new versions.

### Local measurement and evidence checks

For fixed-camera capture, use independently measured markers to solve the ground-plane transform and compare calibrated lengths against the drill layout. Time sprint and Illinois from the protocol's start/finish events using frame presentation timestamps. Count wall hits from the prescribed-foot target strike and first-touch stop inside the box. A video timestamp and an on-device result are claims. Neither proves authenticity.

- **Ball scale.** Use nominal `D = 0.22 m`. For a stationary Size-5 ball observed near each marker depth, compute `s_i = D / median(diameter_px_i)`. Under a locally valid projection, `length_m = length_px × s_i`. Compare ball-derived scale to independently surveyed ground scale near that marker with `relativeError = abs(s_ball / s_ground − 1)`. Use ground homography for full-course geometry. Initial fixture tolerances are ≤10% scale disagreement, ≤5% measured course-length disagreement and at least five clear ball observations per calibration station. Low resolution or inconsistent geometry triggers retest. Perspective and ball size tolerance require field validation. [IFAB Law 2](https://downloads.theifab.com/downloads/laws-of-the-game-202627-single-pages?l=en#page=55)
- **Gravity.** Use a separate marked vertical plane with known vertical reference and a near-vertical, untouched free-flight segment. With upward displacement `y` in metres and relative presentation time `t` in seconds, fit `y(t) = b0 + b1 t + b2 t²` by least squares. Estimate `g_hat = −2b2` and compare `abs(g_hat − 9.8)`. Fixture checks need ≥10 distinct timestamps over ≥0.35 s, fit RMSE ≤0.08 m and deviation ≤2.0 m/s². Exclude occluded/contact frames and require a continuous feasible segment. Use timestamps and calibration quality gates. Failures or low confidence trigger retest. These tolerances are hypotheses for device trials, and browser metadata and aggregate traces never establish video integrity. [NIST standard gravity](https://physics.nist.gov/cuu/pdf/CODATA_RMP2000.pdf#page=14)
- **Liveness and structured summary.** Reveal a bounded two-gesture sequence before the drill during uninterrupted capture. Connected sessions use a server nonce. Offline practice uses local prompts. The strict summary contains `gestureResult` (pass/fail/unknown), `scaleErrorBp` (0–10,000), `courseErrorBp` (0–10,000), `scaleObservationsMin` (0–120), `gravityMmS2` (0–30,000), `gravityRmseMm` (0–1,000), `gravitySampleCount` (0–240), and `gravitySpanMs` (0–10,000). Unavailable numeric measurements use null and produce low confidence. Send only aggregate summaries. Never transmit frames, trajectories, per-frame pose coordinates or image embeddings.

### Three-tier Trust Score

| Tier | Entry and allowed transition | Visibility |
|---|---|---|
| `offline_queued` | Local offline capture starts here. Sync without a server-bound live challenge preserves the lower-confidence tier even after receipt. Anomaly takes precedence and moves it to `flagged_retest`. A separate supervised/connected retake can supersede it. | Guardian sees pending or synced state. Authorized scout can include synced lower-confidence synthetic results via filter. |
| `review_ready` | Connected with current consent, a consumed bound challenge and a passing summary, or an explicitly scoped independently supervised retake. Means eligible for review. A credible later discrepancy can move it to `flagged_retest` through review. | Eligible for authorized scout view under sharing policy. School, squad and solo pathway labels carry independent provenance. |
| `flagged_retest` | Liveness, geometry, gravity or insufficient quality flags. Guardian can open a separate appeal. Upheld appeal can restore the justified prior tier if the signal was invalid or authorize a new linked attempt. Denial preserves the original flag, with retry allowed. | Guardian sees reason and next step. Keep flagged metrics out of default scout comparisons. |

Server evaluates tier independently of the client's enum and never upgrades offline solely for reconnecting. Use append-only audit on transition and preserve challenge/appeal attribution. A coach may attest provenance and a scout may report a trial discrepancy. Only an independent reviewer can adjudicate sanctions or appeals. Score performance and trust separately. No silent bans or percentile penalties.

## 6. Visual and interaction specification

The visual reference is an evening district match on a chalk-marked dirt pitch. Open with the drill course and a labelled sample passport. Use chalk markings to explain the field layout, dry-earth amber for attention, and floodlight-white text on cool green-black surfaces. Keep the radial marks of the pitch and the radar meaningful to the user's current task. Use flat, separated rows for records and one tight status area for consent, offline and retest feedback. Avoid decorative eyebrows, gradients, glass panels, gratuitous badges and a grid of interchangeable cards.

| Tailwind v4 semantic token | Hex | Use |
|---|---|---|
| `pitch` | `#101D19` | Page background |
| `dugout` | `#1D3028` | Comparison panels and nav |
| `chalk` | `#F5F4EC` | Primary text and field markings |
| `floodlight` | `#D9F3C4` | Primary action, paired with pitch text, and focus indicator |
| `dry-earth` | `#F2B875` | Offline/retest emphasis, always paired with a text label |
| `touchline` | `#A1B7AB` | Secondary text and operative separator |

Use CSS-first Tailwind `@theme` aliases with print overrides. Prefer self-hosted Barlow Condensed at two weights for score and section typography and system sans for readable body copy with local-script fallbacks. Limit fonts to one small subset or use system-only where download budgets fail. Keep 16 px body text, tabular numerals for performance, visible keyboard focus, WCAG AA contrast in tested combinations, and 44 × 44 px primary touch targets. Keep directional controls distinct by icon and label. Honor reduced motion and never rely on animation to signal progress.

```text
Mobile       Scout Radar > Filters > candidate rows > passport > invite
             Capture > setup checklist > gesture > drill > saved/sync/retest
Wide         Filters | candidate rows | selected passport preview
Print        Dossier heading > radar + metric table > trial checks > limitations
```

- **Scout Radar.** Filter by U-13/U-15/U-17/U-19, primary position, state/district, drill percentile floor and trust tier. Share filter state in an authenticated URL only when it includes no profile identity. Start with current consented, review-ready synthetic profiles and an explicit lower-confidence inclusion control. Use server pagination and stable tie ordering. Label empty states with a way to adjust filters. Expose “Send trial invite” only for eligible verified scout sessions.
- **SVG radar.** Three equal-angle axes begin at the top and rotate clockwise for acceleration, change of direction, and first touch. Use radius `R × percentile / 100`, rings at 25/50/75/100, and axis labels. Omit missing/flagged points and show gaps rather than mapping them to zero. Provide a visible numerical table and accessible SVG title and description. Use fixed geometry and measured labels for mobile, with trust shown in separate labelled rows.
- **Printable dossier.** A4 portrait with grayscale contrast, captioned chart and numeric table, fixed-order observations, actionable in-person checks, and benchmark limitations. Print via browser CSS with visible “Synthetic demo” provenance and no QR, real identifiers, private credentials, URLs with tokens or raw frames. Recheck authorization per dossier request. Never export raw media.
- **Device and bandwidth.** Support 320 px layouts without horizontal scrolling. Render the landing and public example without downloading MediaPipe until capture is explicitly prepared. Goal ≤250 KiB transferred for the first route before model download, measured on the contest build. Show bytes and a deliberate download action for model assets, with drill instructions and deterministic synthetic fallback available without that download. Test 360 and 768 px widths, low network, offline reload, large text, focus order, and print preview with no clipping.

### Stage 6.5B addendum

The project owner approved separate transfer budgets for the two landing paths. The core/reduced-motion landing shell stays at or below **250 KiB** (measured at 244.1 KiB). The complete enhanced landing at `/`, including the shell, locally bundled Three.js and `public/textures/turf.jpg`, stays at or below **500 KiB**. WebGL loads automatically on supported browsers when reduced motion is off. Both paths use zero external CDNs and make zero third-party requests. This addendum supersedes the single landing budget above for the WebGL path.

### Real stadium GLB addendum

The owner approved replacing the procedural landing stadium with the supplied Blender GLB. This supersedes the Stage 6.5B enhanced-path budget. The core/reduced-motion landing remains at or below **250 KiB**, including the local static stadium poster. Chromium measured **253,282 bytes (247.3 KiB)** for the shell and **1,811,603 bytes (1.73 MiB)** for the complete automatic WebGL path on the local production build. The enhanced transfer ceiling is **3 MiB**, including the original 2,471,232-byte GLB, to allow for transports that do not compress the model. The model loads after the static hero and uses only bundled Three.js, embedded images and same-origin assets. CSP, zero third-party requests, and the capture-only camera policy remain required.

## 7. Branch and PR roadmap for Stages 3–8

Each PR targets `main` and starts after its listed dependency merges unless formally stacked. Request `@codex review` after making the PR ready and repeat on materially changed diffs. Resolve actionable findings, require passing CI and human sign-off, and record review evidence before merging. GitHub remote, repository integration and review entitlement must be verified when opening the first PR. Keep GitHub review separate from deployed product runtime. [Codex GitHub review guidance](https://developers.openai.com/blog/custom-code-review-rules-for-codex)

| Stage | Branch | PR title and merge gate |
|---|---|---|
| 3A Build | `codex/build-foundation-auth` | **Build foundation, synthetic auth, and SQLite migrations**. Gate on local setup, pinned packages, workspace isolation, verified DTOs and seeded login. |
| 3B Build | `codex/build-offline-benchmarks` | **Build offline capture, trust checks, and percentile engine**. Depends on 3A. Gate on pure math, shape limits, no video egress, replay-safe sync and a responsive capture flow. |
| 3C Build | `codex/build-scout-workflows` | **Build Scout Radar, dossiers, and trial trust workflows**. Depends on 3B. Gate on all three trust paths, invite lifecycle, appeal, scout filtering and accessible print. |
| 4 Test | `codex/test-contest-regression` | **Add contest regression and offline E2E coverage**. Depends on 3C. Gate on the release matrix below and recorded device/browser gaps. |
| 5 Review | `codex/review-safeguarding-security` | **Review safeguarding, permissions, and release risks**. Depends on 4. Gate on findings triage, provider eligibility, abuse controls and independent review of trust and privacy behaviour. |
| 6 Document | `codex/document-contest-demo` | **Document contest demo and operating limits**. Depends on 5. Gate on clean-room setup, synthetic walkthrough, runbook and evidence pack. |
| 7 Ship | `codex/ship-synthetic-demo` | **Ship the synthetic-only Vercel Hobby demo**. Depends on 6. Gate on explicit deploy approval, Turso migrations, secret handling, quota checks, production smoke and rollback evidence. |
| 8 Automate | `codex/automate-ci-and-release-checks` | **Automate CI checks and release evidence**. Depends on 7. Gate on least-privilege workflows, no production secrets on untrusted PRs, no paid dependency and no automated merge/deploy assumption. |

Stage 3 introduces minimal checks with each feature. Stage 4 expands coverage. Stage 8 consolidates repeatable reporting. Use `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` and `npm run build` once Stage 3 defines those scripts. Use Vitest for anchor boundaries, ties, ages, deterministic dossiers and status transitions, plus local SQLite integration for authorization, database constraints, idempotency and audit atomicity. Use Playwright isolated personas and role-based locators for wrong-scope access, consent revocation, offline reload/sync, invite/appeal, mobile and print. Assert zero raw media or unexpected origins in network observations against synthetic fixtures. Record consent, verification, contest scope and cost limits in the release evidence.

Stage 2 commits plans only. Before Stage 3 begins, approve the synthetic persona approach, shared position anchors with a new U-19 fixture row, and the time-limited workspace/budget gates. Nonce-based online rendering costs compute and prevents caching privileged pages. The separate static offline shell preserves offline access and requires its own test coverage. With no remote video, scouts see bounded signals and must use a supervised retest for stronger evidence.
