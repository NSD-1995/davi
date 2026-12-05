# Platform Admin deployment and recovery

Use the existing PostgreSQL, NestJS and Next.js deployment. This change does not
publish or deploy the application, send real provider email, or reset the database.

## Before deployment

1. Back up the database with `pg_dump --format=custom`, using protected connection
   environment variables. Keep encrypted backups outside the repository.
2. Back up the configured private upload directory and curriculum asset store.
   Database backups alone do not contain uploaded source/PDF/image files.
3. Verify restore with `pg_restore` into a **new isolated database** and a copied
   asset directory. Do not restore over a live database for a verification run.
4. Run `node --env-file=.env scripts/verify-platform-migrations.js` from
   `apps/backend`. This local-only script clones schema into a temporary database,
   applies pending Platform Admin migrations, and drops only that generated test
   database. It needs PostgreSQL CLI tools and database-creation privileges.
5. Review all migration SQL and take a backup before production application.
   Apply with `prisma migrate deploy`; never use migrate reset or db push in production.
6. Generate the Prisma client and build both applications. Restart backend workers
   after migration; do not serve an old client against a new schema.

## Authentication

- Production requires a private `JWT_SECRET` of at least 32 characters.
- Password changes, account status changes, school status changes and administrator
  resets revoke applicable existing sessions. Existing pre-upgrade tokens require
  a fresh sign-in because they have no session-version claim.
- Provision the very first platform administrator through the controlled CLI:
  `node --env-file=.env scripts/bootstrap-platform-admin.js`.
  Set `DAVI_BOOTSTRAP_EMAIL` in the process environment. An optional
  `DAVI_BOOTSTRAP_PASSWORD` must be at least 12 characters. Otherwise a secure
  temporary password is generated and printed once. Never log or persist that
  output in repository files. The CLI refuses to overwrite an existing platform
  administrator. Normal subsequent accounts use Settings → Account and Security.
- The browser must use HTTPS in production. Configure CORS for the actual frontend.
- The authentication rate limit is process-local. Put an appropriately configured
  shared rate limiter at the reverse proxy if deploying multiple backend instances.

## Notification provider contract

In-app delivery uses the existing Notification outbox. To use email, configure
`NOTIFICATION_EMAIL_ENDPOINT` and, when required, `NOTIFICATION_EMAIL_TOKEN` in the
backend environment. The endpoint accepts JSON `{to,subject,text}` and returns a
successful JSON response containing its message `id`. It **must** honor the
`Idempotency-Key` header, which is the stable notification ID on every retry.
Do not connect a provider without idempotency support without first implementing
an adapter that supplies equivalent deduplication.

`NOTIFICATION_EVENT_CHANNELS` defaults to `IN_APP`; use `IN_APP,EMAIL` to queue both
for school administrator lifecycle events. `NOTIFICATION_MAX_ATTEMPTS` defaults
to 3, with exponential backoff. Manual retries preserve lifetime attempt numbers.
`NOTIFICATION_WORKER_DISABLED=true` disables local worker startup for controlled
tests. Email acceptance is recorded as `SENT`, never as confirmed delivery.
Delivery confirmation callbacks are not implemented or claimed.

Templates use the existing event code (for example `SCHOOL_WELCOME`) and safe
plain-text variables. Secrets and temporary passwords never enter queued messages
or operational logs. Share initial credentials through a secure separate channel.

## Subscription operation

Dates are UTC calendar dates. Expiry is inclusive through the end of its UTC day.
Month-based periods use the clamped next anniversary minus one day; this policy is
covered by explicit month-end and leap-year tests. Custom expiry is available.
Request-time validity checks enforce access even if the reminder worker is down.
Operational school status remains independent of subscription validity.

New schools default to a configured trial and get their subscription, programs,
onboarding record, administrator, welcome outbox entry and audit record in the
same transaction. No subscription assignment creates an invoice or requires payment.
Existing financial tables and authorized APIs remain available for future work.

Review migrated legacy entitlements before production rollout: features are
backfilled from existing subscription snapshots. Add missing legitimate modules
through the audited entitlement controls rather than silently granting access.

## Required production verification

- Real school administrator activation, recovery and secure credential handoff.
- Real email provider acceptance, failure, retry and idempotency.
- Full source → live subject generation → educator review → book → publish flow,
  including configured image generation and asset backup/restore.
- Desktop, tablet and mobile browser regression for all seven primary modules.
- Reverse proxy, TLS, secret injection, filesystem permissions and worker restart.
- Release dependency audit and installation from the committed lockfile.

See `platform-admin-mvp-final-report.md` for current release gates and limitations.
