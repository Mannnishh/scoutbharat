# Stage 6 · Contest deployment runbook

Use this for an explicitly approved Stage 7 release. The repository currently verifies local SQLite and Chromium. Hosted migration, origin configuration, deployment and rollback are pending.

## Preflight

1. Start from a clean checkout at the approved commit. Run the [local setup and verification commands](../README.md#local-setup-and-verification). Record the commit SHA, intended production origin and operator.
2. Confirm the entrant and contest qualify for personal, non-commercial Vercel Hobby use. Confirm Turso Free and that quota exhaustion will not enable paid service. Use the local demo if eligibility, account limits or configuration cannot be confirmed. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Turso Free](https://turso.tech/pricing)
3. Use a dedicated synthetic Turso database. If reusing a database, confirm its backup and recovery options and verify compatibility with the previously working deployment before migrating.

## Environment and migration

Install from the lockfile. Set these values in a private migration environment, then configure the same database destination and intended app settings in the Vercel Production environment. Keep credentials in the provider secret settings or an ignored local environment file.

| Variable | Stage 7 value |
|---|---|
| `DATABASE_URL` | Dedicated Turso `libsql://` URL. |
| `DATABASE_AUTH_TOKEN` | Token authorized for the target database. The migration operator needs schema-write access. |
| `BETTER_AUTH_SECRET` | Unique deployment secret of at least 32 characters. Keep it stable across deployments unless rotation is intentional. |
| `BETTER_AUTH_URL` | Exact public HTTPS origin. A different preview hostname needs its own matching origin and isolated configuration. |

Leave `SCOUTBHARAT_LOCAL_ADMIN` unset. Vercel supplies its deployment indicators. Avoid exposing any of these values through `NEXT_PUBLIC_`.

From the repository root, with the intended remote URL and token supplied securely:

```sh
npm ci
npm run db:migrate
```

The [migration script](../scripts/migrate.ts) uses Drizzle's LibSQL migrator with the [checked-in SQL](../drizzle/). It reads process settings and local environment files. Confirm the target is remote before running, since the default is local SQLite. A nonzero exit blocks deployment. Record the database identifier and result without recording credentials. Deploy the same approved commit in Vercel using the Next.js preset and Node.js 22 or newer. The repository build command is `npm run build`.

## Hosted smoke checklist

- Open `/` and `/demo` on the configured HTTPS origin. Confirm synthetic notices and that `GET /api/auth/ok` returns 200.
- Follow the [judge walkthrough](../README.md#judge-walkthrough) in a fresh browser profile. Verify Guardian capture, offline reload and reconnect, persona rotation, scout filtering, invite acceptance and A4 provenance. Confirm a separate workspace cannot open that dossier and that consent withdrawal blocks subsequent scout access and queued sync.
- Inspect the browser Network panel. Dynamic HTML and protected API responses should carry `private, no-store`. Check online CSP nonces, static offline CSP on `/offline/index.html`, `nosniff`, `no-referrer`, denied camera/microphone/geolocation, and hosted HSTS. Verify same-origin traffic and aggregate-only benchmark writes.
- On the authorized deployment, confirm an empty JSON `PATCH` to each of `/api/v1/admin/benchmarks/{id}` and `/api/v1/admin/endorsements/{id}` returns 404 using a disposable UUID and matching Origin. Confirm `/api/debug` and `/debug` return 404 and the unlisted Better Auth sign-in route returns 404 for a same-origin empty JSON POST. Check these against the [admin gate](../src/server/data/workflow-access.ts) and [auth allowlist](../src/app/api/auth/%5B...all%5D/route.ts).
- Record the release SHA, origin, smoke outcomes and free-tier usage. Stop if any privacy gate fails or paid operation would be required.

## Rollback checklist

1. Record the suspect deployment and suspend public demo use if authorization, privacy or integrity checks fail.
2. Confirm the immediately previous production deployment has a compatible database schema and origin configuration. Use Vercel's Instant Rollback when eligible. It restores the earlier deployment and its configuration. It does not undo Turso migrations or writes. [Vercel rollback](https://vercel.com/docs/instant-rollback)
3. If the previous deployment is incompatible or this is the first deployment, use the local fallback. Preserve the affected synthetic database for diagnosis. Use a separately verified restore or replacement database before routing traffic back. An approved redeploy must use matching credentials and origin.
4. Repeat the public, access, header and offline smoke checks before reopening. Existing browsers may retain service-worker assets or previously saved/printed output. Verify recovery from a fresh browser profile and from a profile that visited the failed deployment. Record the active deployment, database decision and checks.
