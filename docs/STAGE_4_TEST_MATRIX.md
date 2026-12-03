# Stage 4 · Contest regression

The [Stage 2 release matrix](STAGE_2_PLAN.md#7-branch-and-pr-roadmap-for-stages-38) runs against isolated synthetic workspaces and disposable local SQLite databases.

| Release check | Coverage |
|---|---|
| Benchmark math and presentation | Vitest checks all 12 age/drill anchor sets, both interpolation segments, saturation, tied inputs, the March 1 leap-day rule and cutoff changes across all four brackets. The rendered radar rounds half-up. The SQLite-backed Radar API sorts by the original score, uses ID order for exact ties and retains full precision in its response. |
| Dossier logic | Vitest covers each metric bin, unavailable and flagged evidence, fixed order, all four position-specific trial check sets, byte-for-byte offline parity and rejection of extra identity fields from the output projection. |
| Squad quorum | Unit cases cover 11 vs 12 eligible and cast votes, rounded two-thirds thresholds and impossible counts. Integration checks exclude the subject and another player tied to the subject's guardian, and verify that eight of 12 valid votes activate the claim. |
| Protected API | Integration exercises all 16 protected methods under `/api/v1` without a session, including the local-only admin handlers when enabled. It also checks mismatched persona CSRF, wrong roles, cross-workspace object access and scoped list results, cross-academy invites, and production admin denial. Browser tests check passport and dossier denial from a separate authenticated workspace. |
| Consent and offline | Integration verifies withdrawal removes a prospect from Scout Radar, blocks scout passport and new invites, and rejects queued sync. Chromium saves, reloads and reconnects with `offline_queued` preserved, then queues another attempt and sees sync pause after server-side guardian withdrawal. The test calls the consent endpoint through the isolated guardian's API client while the page is offline. |
| SQLite, abuse controls and audit | Integration checks foreign keys, single-current consent, valid consent versions, duplicate active invites, single-use challenges, replay receipt vs changed payload, video and multipart rejection, byte limits, atomic quota and Radar's 60-request ceiling with `Retry-After`. Audit checks use synthetic DOB, contact and request canaries and confirm an accepted write produces one audit event across retries. |
| Invite and appeal lifecycle | Chromium covers scout send, guardian accept, and guardian appeal opening and withdrawal. Integration covers invalid transitions, scout completion and discrepancy reporting, and independent local-admin adjudication, decision binding, replay prevention and school grade correction. |
| Layout, keyboard and print | Chromium checks 320, 360 and 768 px layouts, the entry skip link and keyboard order, accessible radar and the private dossier. Print assertions cover visible synthetic provenance, a single portrait A4 PDF page and dossier geometry within printable bounds. |
| Browser network | Every Chromium test observes browser-context requests, including service-worker traffic Chromium exposes. The test checks same-origin traffic and rejects media content types, multipart bodies, model asset URLs and media resources. The capture API independently rejects media uploads in integration tests. |

The keyboard test exposed one application bug. Activating “Skip to content” did not focus the main landmark in Chromium. The fix gives the landmark `tabIndex={-1}` so it can receive focus from the fragment link without adding a Tab stop.

## Verification gaps

- Firefox and WebKit offline/service-worker behavior, Safari standalone installation and physical low-end Android devices remain unverified. Chromium uses emulated viewport sizes and offline mode.
- Physical pitch measurement, live camera and real media capture remain outside this synthetic demo. The browser tests cover synthetic drill summaries.
- Hosted Turso, Vercel edge behavior and deployed quotas remain unverified. The local install and browser build use SQLite.
- Full assistive-technology testing, system font scaling, physical printer output and throttled mobile-radio performance remain unverified. The print and focus assertions use Chromium.
