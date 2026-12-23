# DevSuzon portfolio

A Next.js App Router application in TypeScript. Public pages are pre-rendered or server-rendered React. The contact form and the private admin area use Supabase over HTTPS.

## Run it locally

You need Node 24 and npm. You do not need Docker, the Supabase CLI or any hosted account.

```sh
npm ci
npm run setup:local
npm run dev
```

- Site: <http://localhost:3000>
- Admin: <http://localhost:3000/admin>
- Login: the generated email and password are in `.local/admin-login.txt`

Use `localhost`, not `127.0.0.1`. The session cookie is `Secure`, and Chromium and Firefox accept that over plain HTTP only on localhost. Safari does not, so use another browser for local admin work.

## Commands

| Command | What it does |
| --- | --- |
| `npm run setup:local` | Creates local secrets, `.env.local`, the database and the admin login. Running it again changes nothing. |
| `npm run dev` | Starts or reuses the local database, then runs Next.js with hot reload on port 3000. |
| `npm run db:status` / `npm run db:stop` | Shows or stops the local database. Data stays in `.local/data`. |
| `npm run lint` / `npm run typecheck` | Static checks. |
| `npm test` | Unit and contract tests, fully offline. |
| `npm run test:integration` | The server code over HTTP against a temporary local backend. |
| `npm run test:e2e` | Builds the app and runs Playwright against it. Run `npx playwright install chromium webkit` once first. |
| `npm run build` / `npm start` | Builds and serves the optimized app on port 3000. |
| `npm run artwork` | Regenerates the concept studies in `public/assets/studies/`. |

`npm run test:e2e -- --skip-build --project=admin --no-deps` reuses the last test build and runs only the admin checks. The full suite finishes public-page checks before the admin tests change shared content.

The database keeps running after you stop `npm run dev`. Use `npm run db:stop` when you are finished.

## Local and hosted configuration

Locally, `scripts/local/backend.ts` stands in for Supabase. It runs PostgreSQL (PGlite) in a Node process bound to 127.0.0.1:54390, applies the real migration with a random key, and answers the Auth and RPC calls the app makes. It is not Supabase itself: hosted Auth settings, network rules and rate limits only exist in the hosted project.

The app and every local command reject a `SUPABASE_URL` that is not a loopback address, before sending anything. A remote address is accepted only by a production build with `VERCEL=1` or `DEPLOYMENT_TARGET=hosted`. For that reason, do not run `vercel env pull` into `.env.local`.

Google delivery is simulated locally and nothing is sent. On `/admin/google`, connect one of these made-up addresses to try each outcome:

| Web app URL | Result |
| --- | --- |
| `https://script.google.com/macros/s/simulated-ok-deployment/exec` | Accepted |
| `https://script.google.com/macros/s/simulated-flaky-deployment/exec` | Fails once, then accepted on the retry |
| `https://script.google.com/macros/s/simulated-reject-deployment/exec` | Rejected |

`.env.example` describes every setting. See [docs/deployment.md](docs/deployment.md) for Vercel.

## Where things are

| Path | Contents |
| --- | --- |
| `src/data/portfolio.ts` | Original projects and concepts for a fresh database. |
| `src/data/slugs.ts` | Original item order and legacy redirects. |
| `src/app/(site)/`, `src/app/admin/` | Public and private routes. |
| `src/components/` | Sections, gallery, image viewer, page transitions and admin views. |
| `src/lib/server/` | Validation, database access, authentication and Google delivery. Server only. |
| `src/proxy.ts` | Admin security headers, routing of admin form posts, and the retired `/inbox` routes. |
| `scripts/artwork/` | Source of the concept illustrations. |
| `supabase/`, `google/Code.gs` | The database migration and the Apps Script shown on `/admin/google`. |

## Manage projects and gallery

Open [Projects](http://localhost:3000/admin/projects) for shipped work or [Gallery](http://localhost:3000/admin/gallery) for concepts. Use **Add** to create an entry or **Edit** to change one. Choose a name, subtitle, description, category and cover. The URL slug is generated from the name unless supplied and stays fixed after creation.

- New entries start as drafts. Publish to list an item in the archive. **Feature on homepage** also includes it on the homepage once published.
- Use the arrows to order entries within a collection. The same order drives previews and detail page navigation. In the editor you can add, remove and reorder story sections and captioned images.
- Upload still JPEG, PNG or WebP images up to 24 megapixels. Keep the combined uploads below 4 MB per save. The server compresses images to WebP. You can save and add more in a later edit.
- **Unpublish** keeps the entry as a draft. **Delete** in the editor asks for confirmation and removes the entry. Original static assets in `public/assets` remain public.

The first change copies the built-in entries into the private `portfolio` setting. Further changes use that database snapshot. Image bytes are stored separately in private settings, with access checked at `/api/work-images/[id]`. No migration or rebuild is required. Local changes stay in the local database. Deploying code does not copy them to another environment.

## Manage Behind the code

Open [Behind the code](http://localhost:3000/admin/about) to change the homepage biography, heading, portrait, image description, location, local clock, tools and LinkedIn link. Separate paragraphs with a blank line. List tools in display order, separated by commas or line breaks. Clear the tools or profile URL to hide them. The footer has its own LinkedIn link.

Save with **Show on homepage** unchecked to hide the section and its navigation links while keeping the saved content. You can replace the portrait with a JPEG, PNG or WebP under 4 MB or restore the original photo. The original asset stays public. The existing private settings store holds the profile under `about`, separately from the work catalog.

## Experience timeline and résumé

Open [Experience](http://localhost:3000/admin/experience) to manage the [homepage timeline](http://localhost:3000/#experience). Use **Add entry** for a job, promotion or project. Enter a company, position, optional dates and one achievement per line. Upload a JPEG, PNG or WebP logo or use the company initials. Entries start as drafts. Publish, reorder or unpublish them in the list. Open **Edit** to change or delete an entry.

Section settings control the heading, introduction, visibility and résumé download. The included one-page [portfolio résumé](output/pdf/mazharul-islam-suzon.pdf) summarizes the existing project descriptions. Timeline edits do not change the PDF. Upload your own PDF up to 3 MB or restore the bundled copy at any time. Hiding the download or the entire section disables the public PDF route.

Timeline entries and file references use the existing private settings store. No database migration is needed. A hidden section or draft keeps its logo accessible only to a signed-in owner. The timeline only appears when at least one entry is published or the résumé download is enabled.

## Administration

There is no signup. An administrator needs the user ID pinned in the private `admin` setting, a confirmed email equal to `INBOX_OWNER_EMAIL`, and `devsuzon_admin: true` in `app_metadata`. One session is active at a time, for up to an hour. A new sign-in replaces it.

To revoke access by hand, remove `session` and `until` from the `admin` setting and keep `id`. Do not delete the setting to reset a password. Use Supabase Auth for that.

An inquiry is saved before any notification is attempted, so a delivery failure never loses a message.

## Troubleshooting

- **"SUPABASE_URL must be a loopback address"**: a hosted value is in your shell, `.env` or `.env.local`. Remove it.
- **"was not written by this tool"**: move your own `.env.local` away and run setup again.
- **Port 3000 or 54390 is in use**: the commands never stop other programs. Free the port and retry.
- **Forgotten local password**: it is in `.local/admin-login.txt`.
- **Start with an empty database**: `npm run db:stop`, delete `.local/data`, then `npm run setup:local`.

The original static site and Worker are on the `legacy/worker-site` branch, which exists only in this clone until you push it.
