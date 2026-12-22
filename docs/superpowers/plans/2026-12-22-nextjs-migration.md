# Next.js Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the hand-built HTML and Worker with a Next.js App Router application that looks and behaves the same.

**Architecture:** Public pages are Server Components fed by one typed content module, with small Client Components for gestures. All HTTP writes go through `Request -> Response` functions in `src/lib/server/`, wrapped by thin route handlers. `src/proxy.ts` rewrites admin POSTs to an internal handler and sets the admin CSP. Local development replaces Supabase with a loopback server over PGlite that runs the real migration.

**Tech Stack:** Next.js 16.5, React 19.3, TypeScript 6, Vitest 5, Playwright 1.66, PGlite 0.6, Node 24, npm.

**Spec:** `NEXTJS-MIGRATION-PROMPT.md`

**Owner decisions that override the spec (22 December 2026):** Docker is not used. The Supabase CLI stack in sections 2, 5, 7 and 8 is replaced by the PGlite server in Task A. The hosting target is Vercel. Nobody deploys as part of this work.

## Global constraints

- The original implementation is `git show legacy/worker-site:<path>`. Copy text exactly, including curly quotes, dashes and `·`.
- No writes outside this repository. No deploys, pushes, commits, or requests to hosted services. Never print secrets.
- Unchanged files: `.openai/hosting.json`, `drizzle/`, `supabase/migrations/001_portfolio.sql`, `supabase/functions/`, `google/Code.gs`.
- No new runtime dependencies. No UI kit or animation library. No `dangerouslySetInnerHTML`.
- `src/lib/server/**` starts with `import 'server-only'` (Vitest aliases it to an empty module). No `NEXT_PUBLIC_*` variables.
- Files run directly by Node (`scripts/**`) use erasable TypeScript and import with `.ts` extensions.
- Next.js 16 documentation is in `node_modules/next/dist/docs/`. Read the relevant page before using an API.

## Review focus

1. Back from a detail page after a reload: the preview, filters, scroll and focus still come back.
2. Real Supabase values left in the shell or `.env.local` (for example from `vercel env pull`) while running locally: refuse before any request.
3. Submitting the contact form without JavaScript, and with the database down: readable result page, no lost inquiry.
4. Rapid Next/Previous, Escape during an opening transition: ends in one consistent state.
5. A half-written contact message survives visiting a project and coming back.

## Task A: Local backend and developer commands

**Files:** `scripts/local/{config,backend,server,setup,dev,start,status,stop,test-e2e,test-integration}.ts`, `.env.example`. Test: `tests/unit/local-guard.test.ts`, `tests/integration/*.test.ts`.

**Produces:**
- `config.ts`: `assertLoopback(url: string, port?: number): URL` throws `Error` with `/loopback/` unless protocol is `http:`, host is `127.0.0.1`, `localhost` or `[::1]`, no username or password is present, and the port matches when given. `mergedEnv(root: string, env?: NodeJS.ProcessEnv): Record<string,string>` applies Next.js precedence: process env, `.env.local`, `.env`. `assertLocalEnv(env)` calls `assertLoopback` on `SUPABASE_URL` and rejects `VERCEL=1` or `DEPLOYMENT_TARGET=hosted`.
- `backend.ts`: `startBackend(options: {dataDir?: string; port?: number; workerKey: string; publishableKey: string; ownerEmail: string; ownerPassword?: string}): Promise<{url: string; port: number; db: PGlite; close(): Promise<void>}>`. Omitted `dataDir` means in memory. `port: 0` picks a free port. Binds `127.0.0.1` only.
  - Applies `supabase/migrations/001_portfolio.sql` once, replacing `__KEY_DIGEST__` with the SHA-256 hex of `workerKey`. Never edits that file.
  - `auth.users` and `auth.sessions` tables hold a scrypt password hash, confirmed email, `app_metadata`, and SHA-256 token hashes with expiry. Seeds one confirmed owner with `app_metadata.devsuzon_admin=true` and pins `{id}` in `devsuzon.settings` key `admin`. Seeding never overwrites an existing user, password, form setting or session.
  - `POST /rest/v1/rpc/devsuzon_api` runs in one transaction as `set local role anon` with `request.headers` set from the real request headers. Database errors return 4xx JSON as PostgREST does: 401 for insufficient privilege, 400 otherwise.
  - `POST /auth/v1/token?grant_type=password`, `GET /auth/v1/user`, `POST /auth/v1/logout?scope=local` match Supabase Auth response shapes used by the app. Bad credentials 400, bad or expired token 401, logout 204.
  - Every route needs the publishable `apikey` header, except `GET /health`, which returns `{ok:true,service:'devsuzon-local'}`.
- `server.ts` runs `startBackend` on port 54390 with `.local/data`, detached, with `.local/backend.pid` and `.local/backend.log`.
- `setup.ts` creates `.local/secrets.json` and `.env.local` (mode 0600), starts the backend, and writes the login to `.local/admin-login.txt` (0600). It is idempotent. An existing `.env.local` that this tool did not write is left alone and reported as an error.
- `dev.ts` runs setup when needed, starts or reuses the backend, then `next dev -H localhost -p 3000`. `start.ts` does the same with `next start`. `stop.ts` stops only the recorded process after `/health` confirms it. `status.ts` prints health and ports without secrets.
- `test-e2e.ts` starts an in-memory backend on a random port, builds to `NEXT_DIST_DIR=.next-e2e` with every setting supplied through process env, serves port 3310, writes credentials to a 0600 temp file named by `E2E_LOGIN_FILE`, runs Playwright with any extra arguments, and cleans up its own processes. `test-integration.ts` runs `vitest run --project integration`.

## Task B: Server logic, admin and proxy

**Files:** `src/lib/server/{env,http,database,form-config,contact,auth,google,google-transport,admin-post,admin-data}.ts`, `src/proxy.ts`, `src/app/api/contact/route.ts`, `src/app/admin/**`, `src/app/api/internal/admin/[action]/route.ts`, `src/components/admin/*`, `public/result.css`. Tests: `tests/unit/{env,auth,contact,google,admin-views,proxy}.test.ts(x)`.

**Produces:** (signatures the tests import)
- `env.ts`: `interface AppEnv {SUPABASE_URL: string; SUPABASE_PUBLISHABLE_KEY: string; SUPABASE_WORKER_KEY: string; INBOX_OWNER_EMAIL: string; GMAIL_SIGNING_SECRET: string; delivery: 'live'|'simulated'|'disabled'}`; `readEnv(source?): AppEnv`. Missing values become `''`. Hosted means `NODE_ENV==='production' && (VERCEL==='1' || DEPLOYMENT_TARGET==='hosted')`. Anything else throws `/loopback/` for a non-loopback `SUPABASE_URL`. `delivery` is `live` only when hosted and (`VERCEL_ENV` is unset or `production`), `simulated` only when not hosted and `GOOGLE_DELIVERY==='simulated'`, else `disabled`.
- `http.ts`: `noStore` headers, `sameOrigin(request)`, `readLimited(request, max): Promise<string|null>` (null when too large), `resultPage(title, message, status, {href,label})` script-free HTML linking `/result.css`.
- `database.ts`: `database<T>(env, operation, args?)`. `form-config.ts`: `formDefaults`, `formConfig(env)`, `publicFormConfig(env)` (defaults with `enabled:false` on failure), `parseFormSettings(params): {config: FormConfig; valid: boolean}`.
- `contact.ts`: `handleContact(request, env, schedule: (job: () => Promise<void>) => void): Promise<Response>`.
- `auth.ts`: `sessionName='__Host-devsuzon'`, `verifySession(env, token): Promise<boolean>` (throws when a service is unavailable), `safeSection(value): AdminPath`, `handleLogin`, `handleLogout` as `(request, env) => Promise<Response>`.
- `admin-post.ts`: `handleAdminPost(path: string, request: Request, env: AppEnv): Promise<Response>` for `/admin/login`, `/admin/logout`, `/admin/form`, `/admin/google`. Same checks and status codes as the Worker.
- `google.ts`: `pairingKey`, `appsScript(env)`, `googleConfig`, `googleDelivery(env, deployment, data)`, `notifyOwner`, `handleGooglePost`. `google-transport.ts`: `googleFetch(env, url, init)`. `disabled` throws without calling fetch. `simulated` never calls fetch, verifies the signature like `Code.gs` and returns the signed receipt; a deployment ID containing `reject` gets 403 and one containing `flaky` fails once per message ID. `live` calls `fetch`.
- `admin-data.ts`: `loadInbox(env, before)` returning `{rows, count, older: number|null, before, formEnabled, gmailOn}`.
- Views are synchronous components: `AdminShell({path, children})`, `LoginView({next, message?})`, `InboxView(data)`, `FormSettingsView({config, saved?})`, `GoogleView({email, script, pairingKey, config, tested?})`.

**Behavior:** A POST with `Accept: application/json` returns `{ok, message}` or `{ok:true, location}` with the same status on failure (success is 200) so forms can show errors in place and keep the draft. Without it, success is a 303 and failure is a result page with the original status. Pages authorize themselves with `verifySession`; the proxy is not the authorization layer. The proxy returns 404 for `/inbox` and descendants, and for direct requests to `/api/internal/*`. It rewrites admin POSTs to `/api/internal/admin/<action>`, and that handler repeats every check.

## Task C: Content, artwork and static pages

**Files:** `src/data/{portfolio,slugs,site}.ts`, `scripts/artwork/{views,build}.ts`, `src/app/{layout,page,not-found,sitemap,robots}.tsx`, `src/app/work/page.tsx`, `src/app/work/[slug]/page.tsx`, `src/components/{sections,gallery,detail,ui}/*`, `src/styles/globals.css`. Tests: `tests/unit/{content,artwork}.test.ts`.

**Produces:**
- `portfolio.ts`: `interface WorkItem {collection:'project'|'concept'; slug; name; kind; deck; categories: string[]; cover: Cover; story: {heading; body}[]; screens: {src; caption; width; height}[]; tags: string[]; visit?: {href; label}; featured: boolean}`; `projects`, `concepts`, `allWork`, `featuredConcepts`, `findWork(slug)`, `neighbors(slug): {previous: WorkItem; next: WorkItem}`.
- `Cover` is `{type:'mockup'; tile: string}` or `{type:'phones'|'browser'|'counter'; className; images: {src; width; height}[]}`.
- `slugs.ts` has no imports: `workSlugs`. `next.config.ts` builds the legacy redirects from it.
- Static markup keeps the original element ids and class names, because the stylesheet uses them.

## Task D: Interactions

**Files:** `src/components/navigation/{TransitionProvider,TransitionLink}.tsx`, `src/hooks/*`, `src/components/gallery/{WorkBrowser,Preview}.tsx`, `src/components/lightbox/Lightbox.tsx`, `src/components/sections/{Computer,Header,ContactForm,LocalTime,Counters}.tsx`. Tests: `tests/e2e/*.spec.ts`.

- Navigation between public pages is client side. React does not animate history traversal, so `TransitionProvider` calls `document.startViewTransition` itself. A capture-phase `popstate` listener holds the event, takes the old snapshot, then re-dispatches it to the Next.js router and resolves when the new pathname commits.
- `pageDirection(from, to): 'next'|'back'|''` in `src/lib/page-direction.ts`: home to archive is `next`, archive to home is `back`, a neighbor in the same collection is `next` or `back`. Only these, preview to detail, and detail back to preview animate.
- `history.scrollRestoration` is `manual` while mounted and `auto` on `pagehide`. Scroll is stored per history entry and in `sessionStorage`.
- `history.state.previewState` is `{slug,pageY,modalY,work,gallery}` as before. The contact draft is kept in memory across client navigation.

## Task E: Verification and documentation

Run every command, compare screenshots at 390, 768 and 1440, scan client assets for secrets, remove `worker/`, old `scripts/*.mjs`, old `tests/*.mjs` and generated HTML, then rewrite `README.md` and add `docs/deployment.md` for Vercel.

## Interface between Tasks C and D

Task D owns every file below and exports exactly this. Task C imports them.

```ts
// src/components/navigation/TransitionProvider.tsx
export function TransitionProvider(props: { children: ReactNode }): ReactNode;
export function useNavigate(): (href: string) => void;
// src/components/navigation/TransitionLink.tsx   (renders <a>, prefetches, plain clicks go through useNavigate)
export function TransitionLink(props: Omit<ComponentProps<'a'>, 'href'> & { href: string }): ReactNode;
// src/components/sections/*.tsx
export function SiteHeader(props: { page: 'home' | 'archive' }): ReactNode;
export function DetailHeader(props: { slug: string; collection: 'project' | 'concept' }): ReactNode;
export function Computer(): ReactNode;            // the .computer block with the image, face SVG and tracking
export function Impact(): ReactNode;              // the .impact counters
export function LocalTime(): ReactNode;           // <span id="localtime">
export function CopyEmail(): ReactNode;           // #copy-email button and #copy-status
export function ContactForm(props: { config: FormConfig }): ReactNode;   // the complete <form id="brief">
// src/components/gallery/WorkBrowser.tsx  renders #work and #gallery in page order, plus dialog#viewer
export function WorkBrowser(props: { page: 'home' | 'archive'; projects: WorkItem[]; concepts: WorkItem[] }): ReactNode;
// src/components/lightbox/Lightbox.tsx
export function LightboxProvider(props: { item: WorkItem; children: ReactNode }): ReactNode;  // also renders dialog#lightbox
export function LightboxTrigger(props: { index: number }): ReactNode;  // index 0: the cover <button class="enlarge">, 1..n: <a class="enlarge"> with the screen image
// src/components/navigation/PageEffects.tsx  (magnetic buttons and scroll reveals, re-run per pathname)
export function PageEffects(): ReactNode;
```

Task C owns, and Task D imports:

```ts
// src/components/ui/icons.tsx: <Icon name="chat|mail|pin|copy|grid|previous|next|close|expand|minus|plus|arrow-left|arrow-right" /> (same paths and svg attributes as the original)
// src/components/gallery/Artwork.tsx: <Artwork cover={item.cover} eager? /> renders the .cover or span.mockup markup
// src/components/ui/Logo.tsx: <Logo href width height />
```

`FormConfig` is a type in `src/data/form-config-type.ts`: `{enabled: boolean; title; label; intro; placeholder; confirmation: string; topics: string[]; limit: number}`.
