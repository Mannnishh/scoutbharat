# ScoutBharat engineering rules

Follow the approved scope in [Stage 2 Plan](docs/STAGE_2_PLAN.md). Keep Stage 3 pending until the project owner approves the plan.

- Use Next.js App Router, strict TypeScript, Tailwind CSS v4, Better Auth and Drizzle with LibSQL/SQLite. Use a local SQLite file for development and tests. Use Turso Free and Vercel Hobby only for an eligible, non-commercial, synthetic-only demo with quota caps. Keep a local/read-only fallback and no paid upgrades or paid fallback paths.
- Keep the Tactical Scout Dossier Engine pure, deterministic, offline-capable and zero-PII. No Gemini, external LLM or runtime third-party analysis. Use versioned synthetic percentile references. Treat client capture summaries as untrusted. Retest/appeal replaces automatic adverse action.
- Public contest data is strictly synthetic. Never send raw video, landmarks, biometric identifiers or child contact, location or DOB in payloads, exports, telemetry or audit logs. Keep raw video on-device. Any future real-minor mode requires verified guardian consent before collection, current consent for scout sharing, verified scout access and guardian-mediated contact. Maintain revocation, deletion and independent appeal procedures.
- Put secrets, Drizzle and Better Auth configuration in server-only code. Default to Server Components. Validate strict, bounded Zod contracts, enforce current role and object/organization/consent checks at every entry point, use secure cookies and CSRF protection, rate-limit sensitive flows and keep protected responses out of caches. Require strict CSP and secure headers. Audit sensitive state changes without copying request bodies.
- Read relevant installed instructions in `.agents/skills/`. Use `next-best-practices` for App Router, `security-best-practices` for security work, `better-auth-best-practices` for auth, `frontend-design` and `tailwind-design-system` for UI, `code-simplification` during behaviour-preserving cleanup, `vitest` for unit/integration and `playwright-best-practices` for browser tests. Consult references for the pinned versions.
- Keep code direct, scoped and readable. Reuse existing logic when it preserves semantics. Avoid speculative abstractions and unrelated cleanup. Preserve existing caller behaviour, state transitions and retries when simplifying.

For UI motion, consult `find-animation-opportunities` to identify useful interactions and `improve-animations` to audit existing motion. Use native CSS and inline SVG for core UI motion, honor reduced motion, and preserve the strict CSP.

The project owner approved split landing transfer budgets for the real stadium GLB overhaul. The core/reduced-motion landing shell must stay at or below 250 KiB (251,104 bytes on mobile and 251,182 bytes on desktop measured). The complete WebGL-enhanced landing at `/`, including the core shell, locally bundled Three.js and `public/models/stadium.glb`, must stay at or below 3 MiB (1,809,710 bytes measured in Chromium with local production transfer compression). The ceiling accommodates the original 2,471,232-byte model where transport compression is unavailable. The enhancement loads automatically on supported browsers when reduced motion is off. Both paths must use zero external CDNs and make zero third-party requests.

Use `ui-ux-pro-max` as a design and accessibility reference. Keep generated preview assets and remote font imports out of the app. Apply existing self-hosted font, CSP, and transfer budget rules to any design suggestions.

## Verification before merge

Once Stage 3 defines the scripts, run `npm ci`, `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` and `npm run build`. Use synthetic fixtures only. Report checks that could not run. For docs-only changes before scaffolding, verify links, scoped diff, and `git diff --check`. Request `@codex review` in the connected GitHub PR, resolve actionable findings, and obtain human approval before merging.

For PR review, prioritize any cross-workspace or cross-profile access, consent or real-data leakage, and any path that sends media or secrets off-device or silently raises evidence confidence.
