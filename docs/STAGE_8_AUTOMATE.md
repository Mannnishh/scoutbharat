# Stage 8 · Automate

Run `npm run verify:evidence` from the checkout. The read-only Node script checks 11 required documents, local Markdown links, tracked text for common credential and personal-data patterns, and the CSP and camera declarations in `src/proxy.ts`. It skips external URLs, fragment-only links, ignored proof images and binary contents. Failures identify the file or missing requirement and return a nonzero exit code. The scan is a targeted guardrail. Browser tests exercise the actual response headers.

| Workflow | Trigger | Checks |
|---|---|---|
| [CI](../.github/workflows/ci.yml) | Pull requests and pushes to main | Clean install, lint, typecheck, unit and integration tests, production build, evidence. New runs cancel stale runs for the same PR or branch. |
| [Scheduled checks](../.github/workflows/scheduled-checks.yml) | Mondays at 03:00 UTC or manual dispatch | Clean install, dependency audit failing at high severity or above, evidence, typecheck and unit tests. |

Both workflows use Node.js 22 and npm caching. They request only repository contents read access, disable persisted checkout credentials and use no project secrets, Turso tokens or Vercel tokens. CI uses disposable local SQLite on the runner. Integration tests create isolated fixtures.

Production deployment approval, physical-device camera and GPU tests, and legal review of verified guardian consent before real-minor intake remain manual. Run `npm run test:e2e` separately for browser coverage. See the [release record](STAGE_7_SHIP.md) and [evidence pack](CODEX_EVIDENCE_PACK.md).
