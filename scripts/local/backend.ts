// A loopback stand-in for Supabase: PGlite running the real migration, plus the Auth calls the app makes.
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL('../../supabase/migrations/001_portfolio.sql', import.meta.url);
const maxBody = 256 * 1024;
const sessionSeconds = 3600;

interface Options {
  dataDir?: string; port?: number; workerKey: string; publishableKey: string; ownerEmail: string; ownerPassword?: string;
}
interface User { id: string; email: string; password_hash: string; email_confirmed_at: Date; app_metadata: object }
interface Reply { status: number; body?: unknown }

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

function hashPassword(password: string, salt = randomBytes(16).toString('hex')): string {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
function passwordMatches(password: string, stored: string): boolean {
  return timingSafeEqual(Buffer.from(hashPassword(password, stored.split(':')[0])), Buffer.from(stored));
}
const publicUser = (user: User) => ({
  id: user.id, aud: 'authenticated', role: 'authenticated', email: user.email, email_confirmed_at: user.email_confirmed_at,
  app_metadata: user.app_metadata, user_metadata: {}, is_anonymous: false,
});

/** Creates the schema and the owner once. Later starts change nothing. */
async function initialize(db: PGlite, options: Options): Promise<void> {
  const digest = sha256(options.workerKey);
  await db.transaction(async tx => {
    const existing = await tx.query<{ ready: boolean }>("select to_regclass('auth.meta') is not null as ready");
    if (!existing.rows[0]!.ready) {
      await tx.exec('create role anon; create role authenticated;');
      await tx.exec(readFileSync(migration, 'utf8').replace('__KEY_DIGEST__', digest));
      await tx.exec(`
        create schema auth;
        create table auth.meta (key_digest text not null);
        create table auth.users (id uuid primary key, email text unique not null, password_hash text not null,
          email_confirmed_at timestamptz not null, app_metadata jsonb not null);
        create table auth.sessions (token_hash text primary key, user_id uuid not null references auth.users(id),
          expires_at timestamptz not null);`);
      await tx.query('insert into auth.meta values ($1)', [digest]);
    }
    const meta = await tx.query<{ key_digest: string }>('select key_digest from auth.meta');
    if (meta.rows[0]!.key_digest !== digest) {
      throw new Error('The local database was created with a different Worker key. Restore .local/secrets.json, or delete .local/data to start over.');
    }
    if ((await tx.query('select 1 from auth.users')).rows.length) return;
    const id = randomUUID();
    await tx.query('insert into auth.users values ($1,$2,$3,now(),$4)', [id, options.ownerEmail.toLowerCase(),
      hashPassword(options.ownerPassword ?? randomUUID()), JSON.stringify({ provider: 'email', devsuzon_admin: true })]);
    await tx.query("insert into devsuzon.settings(key,value) values ('admin',$1) on conflict do nothing", [JSON.stringify({ id })]);
  });
}

async function readBody(request: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  // Keep draining an oversized body so the client can still read the 413.
  for await (const chunk of request as AsyncIterable<Buffer>) if ((size += chunk.length) <= maxBody) chunks.push(chunk);
  return size > maxBody ? null : Buffer.concat(chunks).toString('utf8');
}

async function rpc(db: PGlite, headers: IncomingMessage['headers'], body: string): Promise<Reply> {
  try {
    const { operation, args = {} } = JSON.parse(body) as { operation?: string; args?: unknown };
    // One transaction, so the role and headers never leak into another request.
    const data = await db.transaction(async tx => {
      await tx.exec('set local role anon');
      await tx.query("select set_config('request.headers',$1,true)", [JSON.stringify(headers)]);
      const result = await tx.query<{ data: unknown }>('select public.devsuzon_api($1,$2) as data', [operation, JSON.stringify(args)]);
      return result.rows[0]!.data;
    });
    return { status: 200, body: data };
  } catch (error) {
    const { code, message } = error as { code?: string; message: string };
    return { status: code === '42501' ? 401 : 400, body: { code: code ?? 'PGRST102', message, details: null, hint: null } };
  }
}

async function signIn(db: PGlite, body: string): Promise<Reply> {
  const invalid = { status: 400, body: { error: 'invalid_grant', error_description: 'Invalid login credentials' } };
  let email: unknown, password: unknown;
  try {
    ({ email, password } = JSON.parse(body));
  } catch {
    return invalid;
  }
  if (typeof email !== 'string' || typeof password !== 'string') return invalid;
  const user = (await db.query<User>('select * from auth.users where email = $1', [email.toLowerCase()])).rows[0];
  if (!user || !passwordMatches(password, user.password_hash)) return invalid;
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Math.floor(Date.now() / 1000) + sessionSeconds;
  await db.query('delete from auth.sessions where expires_at <= now()');
  await db.query('insert into auth.sessions values ($1,$2,to_timestamp($3))', [sha256(token), user.id, expiresAt]);
  return { status: 200, body: { access_token: token, token_type: 'bearer', expires_in: sessionSeconds, expires_at: expiresAt,
    refresh_token: randomBytes(16).toString('base64url'), user: publicUser(user) } };
}

async function route(db: PGlite, publishableKey: string, request: IncomingMessage): Promise<Reply> {
  const path = request.url ?? '/';
  const call = request.method + ' ' + path;
  if (call === 'GET /health') return { status: 200, body: { ok: true, service: 'devsuzon-local' } };
  if (request.headers.apikey !== publishableKey) return { status: 401, body: { message: 'Invalid API key' } };
  const body = await readBody(request);
  if (body === null) return { status: 413, body: { message: 'Request body is too large' } };
  if (call === 'POST /rest/v1/rpc/devsuzon_api') return rpc(db, request.headers, body);
  if (call === 'POST /auth/v1/token?grant_type=password') return signIn(db, body);
  if (call !== 'GET /auth/v1/user' && call !== 'POST /auth/v1/logout?scope=local') return { status: 404, body: { message: 'Not found' } };

  const token = sha256(request.headers.authorization?.replace(/^Bearer /, '') ?? '');
  const user = (await db.query<User>(`select u.* from auth.sessions s join auth.users u on u.id = s.user_id
    where s.token_hash = $1 and s.expires_at > now()`, [token])).rows[0];
  if (!user) return { status: 401, body: { code: 401, msg: 'Invalid or expired token' } };
  if (request.method === 'GET') return { status: 200, body: publicUser(user) };
  await db.query('delete from auth.sessions where token_hash = $1', [token]);
  return { status: 204 };
}

function send(response: ServerResponse, { status, body }: Reply): void {
  // The process id lets `db:stop` confirm it is signalling the process that answers.
  response.writeHead(status, { 'x-devsuzon-pid': String(process.pid), 'cache-control': 'no-store',
    ...(status === 204 ? {} : { 'content-type': 'application/json' }) });
  response.end(status === 204 ? undefined : JSON.stringify(body));
}

export async function startBackend(options: Options): Promise<{ url: string; port: number; db: PGlite; close(): Promise<void> }> {
  const ready = Promise.withResolvers<PGlite>();
  ready.promise.catch(() => {});
  const server = createServer((request, response) => {
    ready.promise.then(db => route(db, options.publishableKey, request))
      .catch((error: Error): Reply => {
        console.error('Request failed: ' + error.message);
        return { status: 500, body: { message: 'Local backend error' } };
      })
      .then(reply => send(response, reply));
  });
  // Take the port before opening the data folder: PGlite is single-process, and a second server must stop here.
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });
  const stopServer = () => new Promise<void>(resolve => {
    server.close(() => resolve());
    server.closeAllConnections();
  });

  let db: PGlite | undefined;
  try {
    if (options.dataDir) mkdirSync(options.dataDir, { recursive: true, mode: 0o700 });
    db = new PGlite(options.dataDir);
    await initialize(db, options);
    ready.resolve(db);
  } catch (error) {
    ready.reject(error);
    await stopServer();
    await db?.close().catch(() => {});
    throw error;
  }

  const open = db;
  const { port } = server.address() as AddressInfo;
  let closing: Promise<void> | undefined;
  return { url: `http://127.0.0.1:${port}`, port, db: open, close: () => closing ??= stopServer().then(() => open.close()) };
}
