# DevSuzon

Edit the portfolio in public/ and the project page generators in scripts/. The build embeds assets, the contact service and the admin pages in one Worker. Use Node 24. Only the tests need npm packages.

```sh
node scripts/build-site.mjs
node scripts/validate-artifact.mjs
npm ci --prefix tests
node tests/auth.mjs
node tests/contact.mjs
node tests/gmail.mjs
```

Tests run the migration against in-memory PostgreSQL and simulate Google Apps Script locally. They send no email. Package .openai/hosting.json, dist/server/index.js and drizzle/ from the repository root. The D1 binding and migration history remain for the pre-migration data. The Worker reads and writes only Supabase.

## Administration

Visit /admin/login and enter the existing Supabase administrator’s email and password. The Worker ignores Sites identity headers. Sites audience settings still control who can reach the portfolio and login page. The retired /inbox and /inbox/gmail routes return 404 for everyone.

There is no public enrollment. The devsuzon-enroll function is retired. Admin access requires the Supabase user ID pinned in the private admin setting, a verified email matching INBOX_OWNER_EMAIL and the server-managed devsuzon_admin flag in app_metadata. Missing configuration denies access. Manage the existing account through Supabase Auth.

Supabase Auth handles password sign-in. Only the access token goes in a Secure, HttpOnly cookie. The admin setting in Supabase stores the enrolled user ID, active token fingerprint and expiry. Each protected request checks the active session and current Supabase user, including confirmed email and server-assigned role. One active admin session lasts up to an hour. A fresh sign-in replaces the previous session. Sign out removes the session fingerprint and requests local logout from Supabase Auth. To revoke portfolio access manually, clear the session and until fields while preserving the admin ID. Never delete the admin setting to reset a password. Manage the existing account through Supabase Auth.

Use /admin/form to pause inquiries or change the contact copy, topic choices and message limit. The homepage and POST /api/contact both load the saved configuration. If the database is unavailable, the homepage still renders and offers other contact options. New inquiries are saved before the Worker schedules optional notifications.

## Supabase

The Worker uses SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_WORKER_KEY from Sites runtime settings. Keep the Worker key private. For a fresh project, provision a random 32-byte key encoded as text. Substitute its lowercase SHA-256 hex fingerprint (hash the exact stored text) for __KEY_DIGEST__ in supabase/migrations/001_portfolio.sql in memory before applying it once. The production migration has already been applied.

Keep the devsuzon schema outside the Data API exposed schemas. The public devsuzon_api function and row-level policies check the Worker key. The browser never connects to the database. The import operation was used once to preserve the old inquiry IDs and Google pairing. Do not repeat it during ordinary builds.

## Google Apps Script

Visit /admin/google to pause, resume, test, replace or disconnect forwarding. The page provides the script and an owner-specific key. Keep the key in Script Properties and the Apps Script project private. The web app must run as its owner and allow requests from Anyone so the Worker can send signed requests. The script checks the signature and timestamp before forwarding to the fixed owner address. MailApp only sends email.

Sites holds GMAIL_SIGNING_SECRET as a runtime secret. Changing this secret or INBOX_OWNER_EMAIL requires updating Script Properties and reconnecting. If the owner changes, also replace the script with the version generated for that owner. To update google/Code.gs on Google, save the new script and publish a new version of the same deployment.

Pairing stores a deployment ID after a signed acknowledgment. Only new inquiries trigger forwarding. A transient failure gets one retry with the same ID. Inquiries stay in /admin even if Google rejects a send or its quota is exhausted. An acknowledgment confirms Google accepted the request. Inbox placement is unverified.
