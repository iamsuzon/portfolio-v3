# DevSuzon · portfolio-v3 project handoff

**Start here.** Open the local Codex project `portfolio-v3` at `/Users/marjair/Herd/portfolio-v3`. Use the files there as the working copy. This document describes the last verified cloud version. Check for newer local edits before regenerating pages, merging Git history, or publishing.

## Current state

| Item | Details |
| --- | --- |
| Owner | Mazharul Islam Suzon, full-stack developer and team lead based in Dhaka, Bangladesh |
| Original thread | Clarify DevSuzon change · `6b2985d6-219c-83ec-8cce-2c12abec904a`. The cloud conversation could not be moved into the local project. This handoff is self-contained. |
| Hosted portfolio | [DevSuzon](https://devsuzon-portfolio.dhakar-king-1727.chatgpt.site/) · ChatGPT Sites, Cloudflare Worker, version 22 |
| Sites project | `appgprj_6b294467b3a08191977d8f24df212bb0` |
| Source baseline | `main` at `ef5fe045a3303ff66a458f1c8be8e33be7904a6e` · 23 commits · 79 tracked files |
| GitHub destination | [iamsuzon/portfolio-v3](https://github.com/iamsuzon/portfolio-v3) · public repository · push still outstanding |
| Database and authentication | [DevSuzon in Supabase](https://supabase.com/dashboard/project/mbotoedomhqkpttxftws) · Suzon’s Org · Singapore, `ap-southeast-1` · approved at $0/month on the free plan |
| Owner contact and notifications | `misujon01@gmail.com` · Google Apps Script and Gmail |

**Two access controls matter.** The Worker uses Supabase alone for admin authentication. ChatGPT Sites still restricts the whole hosted site to a custom audience. An unsigned visitor received HTTP 401 before reaching the login screen. The owner wanted access from any browser. Changing the entire portfolio to public is still undecided. Keep the existing audience unless the owner approves a change. A separate Worker deployment would need its own hosting and secret configuration.

## Start a local session

Paste this into a new Codex conversation under `portfolio-v3` after saving this file in the project root.

> Read portfolio-v3-HANDOFF.md and README.md. Work from this local folder and preserve any changes made since the export. Check the Git state and the generated page sources before rebuilding. Verify the Node 24 build and tests. Keep the current design, Supabase-only admin authentication and Google notification flow. Report any missing local configuration without printing secrets. Leave production data, deployment and sharing settings unchanged while setting up locally.

### Build and test

Node 24 is the tested runtime. The portfolio is plain HTML, CSS and JavaScript with a server-side Worker. There is no root npm app or PHP entry point. The test package uses PGlite for in-memory PostgreSQL.

```sh
cd /Users/marjair/Herd/portfolio-v3
node --version
node scripts/build-site.mjs
node scripts/validate-artifact.mjs
npm ci --prefix tests
node tests/auth.mjs
node tests/contact.mjs
node tests/gmail.mjs
```

The build rewrites generated detail pages and concept artwork. Check for local edits to those files first. Run the build again after source changes. The Worker entry point is `dist/server/index.js`. The build needs no production secrets. Tests simulate Supabase Auth and Google delivery and send no email.

For a quick **visual preview** from the project root, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory public` and open [localhost](http://127.0.0.1:8000/). Use the HTML links. A static server or a Herd folder alone cannot run the dynamic form, admin routes or authentication. Full local testing needs a Worker-compatible runtime with environment bindings. The export has no preconfigured local Worker dev command. Use isolated test settings for write tests.

## Design and interaction decisions

The portfolio introduces Suzon as someone who builds e-commerce platforms and SaaS products and leads development teams. Keep the fixed light theme, Inter typography, strong black headings, electric blue accents, generous spacing, responsive grids and original translucent blue retro computer. The hero reads “Hi, I’m Suzon. Full-stack developer.”

- **Hero and navigation.** The computer’s eyes follow mouse movement. Hovering over the face triggers a blink and a different smile. Navigation hides on downward scroll, returns on upward scroll and highlights the active section. Primary buttons respond gently to a nearby mouse. Card arrows animate on hover.
- **Statistics.** Count up on visibility to 128+ live Matjar stores, AED 2.4M+ processed and 10K+ customers. The fourth statistic shows team growth from 3 to 8.
- **Selected work.** Four real case studies with All work, E-commerce, SaaS and Mobile filters. Matjar Online covers UAE e-commerce, SyncToday covers scheduling and bookings, Matjar POS covers mobile point of sale, and Nazmart covers no-code storefronts.
- **Gallery.** Six concepts appear on the homepage. View All opens `work.html`, containing all nine concepts and the four real projects. Categories include websites, dashboards and mobile apps. The concepts are Forma, Ledger, Roam, Tempo, Morrow, Orbit, Still Studio, Petal and Stride. Keep concept work clearly distinguished from shipped products.
- **Previews and detail pages.** Clicking a card opens a full-screen preview with Next, Previous, keyboard and mobile swipe controls. View full details opens a dedicated story with more images. Returning should restore the current item, filters, page position, modal scroll and focus. Next project and Next concept cycle within their own groups.
- **Final motion preference.** Earlier liquid, light-speed and horizontal slide ideas were superseded. Use the same smooth artwork transition and fade as View full details for preview entry and exit, next and previous, swipes, gallery navigation, return journeys and next-item links. Animate filters and stagger section reveals. Respect reduced motion and keep content usable without View Transitions support.
- **Lightbox.** Detail images open full-screen with 1×–4× zoom, reset, pan, pinch, swipe, previous and next. Preserve keyboard navigation, zoom keys and accessible close controls.
- **Other sections.** Services cover full-stack development, technical leadership and fractional CTO work. About includes background and tools. FAQ covers handover, estimates, time zones, engagements and what to send. Contact includes a Dhaka clock, email, WhatsApp and the on-site form.

## Where to make changes

| Files | Responsibility |
| --- | --- |
| `public/index.html`, `public/work.html` | Homepage and full archive. Keep duplicated featured content and slugs consistent. |
| `public/style.css`, `public/assets/` | Responsive visual system, motion, admin styles, local fonts, portraits, computer, product images and artwork |
| `public/app.js` | Face tracking, menus, filtering, previews, history restoration, contact submission and success state |
| `public/interactions.js`, `public/project-transition.js`, `public/lightbox.js` | Smart header, counters, magnetic buttons, scroll reveals, page transitions and image viewer |
| `scripts/build-details.mjs`, `scripts/concepts.mjs`, `scripts/views.mjs` | Detail templates, project captions, concept stories, palettes and SVG artwork |
| `scripts/build-site.mjs`, `scripts/validate-artifact.mjs` | Generate details and bundle public files, Apps Script text and Worker code. Check the ESM fetch handler. |
| `worker/index.mjs`, `worker/admin.mjs`, `worker/auth.mjs`, `worker/gmail.mjs` | HTTP routing, validation, Supabase RPC, admin rendering, authentication and notification delivery |
| `google/Code.gs`, `public/gmail-setup.js` | Google web app source, copy controls and rechecking restored admin pages |
| `supabase/migrations/001_portfolio.sql`, `supabase/functions/devsuzon-enroll/index.ts` | Database schema and retired enrollment endpoint |
| `.openai/hosting.json`, `drizzle/` | Sites identity, historical D1 binding and migrations |
| `tests/` | Auth and database fixtures, contact and Gmail tests, dependency lockfile |

**Adding an item requires more than editing a card.** The generator parses the markup in `public/work.html` and currently checks for exactly four projects and a gallery matching the concept definitions. Update the guard, captions and data when extending those lists. Generated files under `public/<slug>.html` and `public/assets/studies/` are overwritten on build. The Worker serves both slug and HTML paths.

## Contact, administration and Google delivery

| Route | Current behavior |
| --- | --- |
| `POST /api/contact` | Accepts JSON and HTML forms. Validates input, saves to Supabase, then schedules optional email. The main submit action stays on the website and shows an animated success state. |
| [Admin login](https://devsuzon-portfolio.dhakar-king-1727.chatgpt.site/admin/login) | Existing admin email and password. No public setup or signup. |
| `/admin` | Private list of inquiries with email reply links, delivery status, Dhaka timestamps and 20 messages per page |
| `/admin/form` | Change heading, introduction, topics, placeholder, send label, confirmation and character limit. Accept or pause inquiries. |
| `/admin/google` | Review, test, pause, resume, replace or disconnect Google forwarding. Send test triggers a real email. |
| `POST /admin/logout` | Clears the active admin session and requests Supabase sign-out |
| `/inbox`, `/inbox/gmail` | Retired. Both return 404, including for the owner. |

The live check showed one enrolled administrator, an enabled form with a 1,100-character limit, and Google notifications configured and enabled. No live email was sent during handoff verification. The form supports up to 12 topics and limits from 100 to 2,500 characters. The client preserves unsent text and reuses the request ID for unchanged retries. The database deduplicates submissions and limits each email to five new submissions per ten minutes. If Supabase is unavailable, the homepage offers alternative contact methods.

### Database and authentication

- The project started with Sites D1. Two existing inquiries and the Google connection were migrated to Supabase. D1 remains a historical backup. New submissions and settings use Supabase. The unrelated Sonali project was left untouched.
- Private tables are `devsuzon.inquiries` and `devsuzon.settings`. Settings keys include `form`, `google` and `admin`. The Worker calls `public.devsuzon_api` over HTTPS with a publishable key and a private `x-portfolio-key` header. Row-level security and the RPC check the server key. Keep the private schema outside the exposed API schemas.
- The production migration has already run. Do not rerun it or the one-time import against production. For a fresh isolated database, follow the README instructions for replacing `__KEY_DIGEST__` in memory. The migration alone does not provision a new Auth administrator.
- Supabase password sign-in checks the pinned user ID, confirmed owner email and server-controlled `app_metadata.devsuzon_admin` flag. Sites identity headers are ignored. The earlier owner-only password enrollment process is closed. The deployed `devsuzon-enroll` function was replaced by a retired handler.
- One session can be active for up to an hour. A new login supersedes the previous session. The Worker uses a Secure, HttpOnly, SameSite=Lax cookie and verifies the stored fingerprint, expiry and current Supabase user. Preserve the pinned ID when revoking access. Manage password recovery in Supabase Auth. Keep same-origin checks for admin writes.

### Runtime configuration

The hosted Worker receives the following settings from Sites. Values are intentionally absent from this document and the source ZIP.

| Name | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project API base URL |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase REST and Auth API key |
| `SUPABASE_WORKER_KEY` | Private server credential matching the database fingerprint |
| `INBOX_OWNER_EMAIL` | Verified administrator address and Google recipient |
| `GMAIL_SIGNING_SECRET` | Private root secret used to derive the Google pairing key |

Keep secrets in runtime bindings or a secure local secret store. The exported `.gitignore` covers only `dist/` and `tests/node_modules/`. Add exclusions for local credential files before creating any. A Git clone does not copy hosted secrets, database contents, Google authorization or live sessions.

### Google-only notifications

The original request for direct Gmail notifications led to a signed Google Apps Script web app. It runs as the owner, accepts requests from Anyone and verifies the signature and timestamp before using MailApp. It sends to the fixed owner address with the visitor as Reply-To. It does not read Gmail.

If re-pairing is needed, open the private Google settings page, copy its script into the owner’s Apps Script project, set the derived `PORTFOLIO_KEY` in Script Properties, deploy as a web app, authorize email sending, then connect the `/exec` URL. Replacing the root signing secret or owner email requires re-pairing. Editing the checked-in script alone does not update Google.

Only a new saved inquiry triggers delivery. A transient failure gets one retry with the same ID. Signed receipts indicate Google accepted the send request. Inbox placement remains unverified. A delivery failure leaves the inquiry available in the admin panel.

## Git, deployment and follow-up

The cloud checkout used `origin` for GitHub and renamed the original Sites remote to `sites`. GitHub returned HTTP 403 on push even though the account reported push permission. The latest read returned no HEAD or main ref. No successful GitHub push was verified. The local Codex project was listed as a folder without Git metadata at handoff.

**Preserve history without touching the current folder.** The separate `portfolio-v3.bundle` contains all 23 commits. If saved in Downloads, clone it to a new sibling folder. Skip this if the local folder already has the desired history.

```sh
cd /Users/marjair/Herd
git clone -b main "$HOME/Downloads/portfolio-v3.bundle" portfolio-v3-history
cd portfolio-v3-history
git rev-parse HEAD
git rev-list --count HEAD
git remote set-url origin https://github.com/iamsuzon/portfolio-v3.git
git ls-remote origin
```

Compare the sibling clone with the current local project before copying changes. Preserve hidden files such as `.openai/hosting.json`. Review staged files for secrets and unrelated edits. After checking the destination and local GitHub credentials, the intended push is `git push -u origin main`. If the remote has new commits, reconcile them first. Avoid force pushes. Verify that the remote main SHA matches the local commit.

**Hosting.** A GitHub push does not by itself update the deployed Site. The v22 Worker archive included `.openai/hosting.json`, `dist/server/index.js`, `drizzle/0000_inquiries.sql` and `drizzle/0001_gmail.sql` relative to the repository root. Preserve the existing project ID, runtime bindings and migration history when publishing to the same Site. The public folder by itself cannot provide the backend.

### Verification and open items

1. A fresh extraction of the supplied ZIP built successfully. The artifact validator and all three test suites passed. The separate Git bundle was verified. These checks ran in the cloud workspace. The Mac working copy has not been tested here.
2. Check the local Git state and decide whether to restore the full history. Confirm GitHub write access before considering the project backed up remotely.
3. For local end-to-end work, configure a Worker development server and isolated bindings. Check login, sign-out, protected deep links, settings persistence, form retries and mobile navigation. Full signed-in browser testing remains outstanding.
4. Review the hero, filters, preview restoration, lightbox, touch gestures and reduced motion on desktop and mobile. Test notification delivery deliberately with the owner if needed.
5. Resolve the site-wide audience decision before promising access from any browser. The Supabase application login is already in place.

### Milestones in the Git history

| Commit | Milestone |
| --- | --- |
| `1b2781c`–`c5e9824` | Responsive portfolio, fixed light theme, concept gallery and full archive |
| `5c0d1a2`–`5c787dc` | Interactive computer, full-screen previews and detail pages |
| `e0d6438`–`b627f6b` | Iteration from liquid and slide effects to shared artwork fades, state restoration, filter animations and scroll reveals |
| `20b6d7f`–`8f71b5c` | Smart navigation, counters, hover interactions and lightbox |
| `c83f04c`–`fa4dbe6` | Direct form submissions, private inbox and signed Google forwarding |
| `2c2d2d0` | Supabase backend, unified admin and D1 migration |
| `b44bf71` → `ef5fe04` | First-time Supabase enrollment followed by Supabase-only admin login and closed enrollment |
