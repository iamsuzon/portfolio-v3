# Deploying to Vercel

Nothing has been deployed. The existing hosted site still runs the original Worker, whose source is on the `legacy/worker-site` branch. It keeps working until you retire it.

## Before the first deployment

1. Import the repository in Vercel. The Next.js preset is correct: `npm run build`, no custom output folder. Set Node.js to 24.x.
2. Under Settings, Environment Variables, keep **Automatically expose System Environment Variables** on. The app uses `VERCEL` and `VERCEL_ENV` to tell a deployment from a local machine. Without them it refuses the hosted database, shows inquiries as paused and cannot sign you in.
3. Add these variables for **Production only**. Previews refuse to use a database unless you give them their own Supabase project and set `PREVIEW_DATABASE=separate`.

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | The project URL |
   | `SUPABASE_PUBLISHABLE_KEY` | The publishable key. Never the service-role key. |
   | `SUPABASE_WORKER_KEY` | The same key text the current site uses. The database stores its fingerprint. |
   | `INBOX_OWNER_EMAIL` | The administrator's address |
   | `GMAIL_SIGNING_SECRET` | The same root secret the current site uses |
   | `SITE_URL` | The public address, without a trailing slash |

4. Do not run `supabase/migrations/001_portfolio.sql` against the existing project. It has already been applied.

If you cannot read the current `SUPABASE_WORKER_KEY` or `GMAIL_SIGNING_SECRET`, you need new ones. A new Worker key also needs its SHA-256 hex digest in the `devsuzon.authorized()` function, and the current site stops working when that changes. A new signing secret means updating `PORTFOLIO_KEY` in Apps Script and connecting again on `/admin/google`.

## Behaviour to know about

- **One session across both sites.** They share the pinned `admin` setting, so signing in on one signs you out of the other.
- **Email runs only in Vercel's production environment.** Previews never contact Google.
- **Background delivery uses `after()`.** It can take about 23 seconds when Google fails twice. The routes allow 60 seconds.
- **Sign-in limits.** Supabase Auth sees Vercel's addresses instead of the visitor's, so its per-address limits are shared. Consider a Vercel Firewall rate limit on `POST /admin/login` and `POST /api/contact`.
- **Outages.** When Supabase is unreachable, the admin pages show the original error text with status 200, because a Next.js page cannot return 503. Form posts still return 503. Point uptime checks at the message, not the status.
- **Old links** such as `/forma.html` redirect permanently to `/work/forma`.
- **`.openai/hosting.json` and `drizzle/`** belong to the current host. Keep them while that site is live.

## After deploying

Check the homepage form settings, one test inquiry, `/admin/login`, a deep link to `/admin/form`, sign-out, and `/inbox` (404). "Send test" on `/admin/google` sends a real email.
