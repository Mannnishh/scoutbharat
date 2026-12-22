# Stage 7 · Production release verification

Production was verified on 14 December 2026 (IST). PR #7 merged to `main` at `e907fe1ffeaf54eaa7a6ba089fb965977eb413ad`. GitHub’s Vercel status for that commit changed from pending to successful, and the production alias served the new routes. [Live ScoutBharat](https://scoutbharat.vercel.app/) · [PR #7](https://github.com/Mannnishh/scoutbharat/pull/7) · [Production deployment](https://vercel.com/singhmanish0440-1098s-projects/scoutbharat/9XreUcuR9jkFQ7C94so3LUxrrWXx)

## Hosted HTTP smoke

| Request | Observed |
|---|---|
| `GET /`, `GET /join`, `GET /demo`, `GET /trials`, `GET /api/auth/ok` | `200` on all five routes. |
| `GET /offline/index.html`, `GET /offline/offline.css`, `GET /offline/page.js` | `200`. The HTML response used a static, same-origin CSP without a nonce. |
| `GET /capture` | `200`. The HTML response allowed `camera=(self)`. |
| `GET /api/auth/get-session`, `GET /api/v1/trial-invites` signed out | `200` for the session endpoint and `401` for trial invites. Both carried `private, no-store`. |
| Same-origin empty JSON `PATCH /api/v1/admin/benchmarks/{uuid}` and `PATCH /api/v1/admin/endorsements/{uuid}` | `404` on both, using a disposable UUID. |
| `GET /api/debug` and `GET /debug` | `404` on both. |
| Same-origin empty JSON `POST /api/auth/sign-in/email` | `404`. |
| Same-origin empty JSON `POST /api/v1/account/sign-up` and `POST /api/v1/account/sign-in` | `404` with `route_unavailable`. Hosted `/join` displayed the Guest Pass and omitted the member form. |
| `GET /api/v1/trials` and filtered `GET /trials?state=MN&bracket=U-15&position=MID` | `200`. The API returned five sample listings. The filtered board showed the Imphal fixture. |

Inspected dynamic HTML and API responses carried `private, no-store`, nonce-based CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Strict-Transport-Security: max-age=31536000`. Two independent landing requests produced distinct nonces, and the HTML used its corresponding nonce. Both CSP variants used `object-src 'none'`, `base-uri 'none'`, `frame-ancestors 'none'`, and `form-action 'self'`. The inspected routes denied camera except on `/capture`, and all denied microphone and geolocation.

## Hosted browser walkthrough

- The reduced-motion landing transferred **249,959 bytes (244.1 KiB)** against **250 KiB**. The automatic Three.js path transferred **492,922 bytes (481.4 KiB)** against **500 KiB**. Chromium rendered WebGL and fetched the bundled turf automatically, then switched to the fallback when reduced motion was enabled.
- Pinned Chromium verified Guest Player provisioning, camera permission handling with a fake camera, video track release, aggregate-only capture, offline reload and foreground sync. Reconnected attempts kept `offline_queued`. Withdrawing consent paused subsequent benchmark sync.
- Scout Radar filtered to Manipur and fit 360 px and 768 px widths. A separate workspace received `404` for the prospect’s passport and dossier. The dossier printed as one A4 page without clipping, with `Sample Profile` provenance. A scout sent a trial invite and the guardian accepted it, opened an appeal and withdrew the appeal. The guest guardian applied to the Imphal sample trial (`201`), and the saved application persisted after reload. Withdrawing the shared prospect’s consent removed the prospect from Scout Radar and returned `404` for both the player API and print dossier after switching back to scout.
- Browser network monitoring observed zero CSP violations, third-party requests or raw media uploads in the passing hosted suites. Installed Chrome reported a fake camera disconnection. The pinned Chromium rerun passed the camera checks. Guest Pass returned `429` at the configured hourly ceiling, and the follow-up ran after the window reset.

## Rollback and operating limits

The previous production commit `5d4e5d090ef4d931189261c32a1bfb1bb3160919` also had a successful Vercel status. The previous release was observed serving `/` before the new production alias took over. A live rollback and a Turso restore were outside this verification. The application rollback remains conditional on checking the prior deployment against the current database schema and origin configuration. If compatibility is uncertain, use the local fallback and follow the database recovery path in the runbook. [Previous deployment](https://vercel.com/singhmanish0440-1098s-projects/scoutbharat/2gddCNEsqRAwdHqWnuX8R9MNRHTK) · [Rollback checklist](STAGE_6_DOCUMENT.md#rollback-checklist) · [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)

The hosted trials and guest flows exercised the deployed schema. This verification did not run a remote migration or inspect private provider billing and quota dashboards. Hosted operation remains conditional on Vercel Hobby eligibility and Turso Free quotas. Persistent member accounts remain local-only. Physical cameras, mobile camera permission prompts, and Firefox and WebKit offline behavior remain unverified. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Turso plans](https://turso.tech/pricing) · [Release test matrix](STAGE_4_TEST_MATRIX.md)
