// In-memory PostgreSQL running the real migration, plus a stand-in for Supabase Auth.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import type { AppEnv } from '@/lib/server/env';

export const origin = 'https://site.example';
export const ownerEmail = 'owner@example.com';

export async function createSupabase(overrides: Partial<AppEnv> = {}) {
  const env: AppEnv = {
    SUPABASE_URL: 'https://database.example', SUPABASE_PUBLISHABLE_KEY: 'test', SUPABASE_WORKER_KEY: crypto.randomUUID(),
    INBOX_OWNER_EMAIL: ownerEmail, GMAIL_SIGNING_SECRET: '', delivery: 'disabled', ...overrides,
  };
  const password = crypto.randomUUID();
  const db = new PGlite();
  const digest = createHash('sha256').update(env.SUPABASE_WORKER_KEY).digest('hex');
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
  await db.exec(readFileSync('supabase/migrations/001_portfolio.sql', 'utf8').replace('__KEY_DIGEST__', digest));
  const account = { email: ownerEmail, id: crypto.randomUUID(), email_confirmed_at: new Date().toISOString(), app_metadata: { devsuzon_admin: true } };
  await db.query("insert into devsuzon.settings(key,value) values ('admin',$1)", [JSON.stringify({ id: account.id })]);
  await db.exec('SET ROLE anon');

  const auth = { limited: false, down: false, expired: false, revoked: false, changes: {} as Record<string, unknown>, databaseDown: false };
  const sessions = new Map<string, object>();
  const calls: string[] = [];

  async function service(input: string | URL | Request, init: RequestInit = {}): Promise<Response> {
    const url = String(input);
    assert(url.startsWith(env.SUPABASE_URL), 'Unexpected destination: ' + url);
    const headers = Object.fromEntries(new Headers(init.headers));
    const path = url.slice(env.SUPABASE_URL.length);
    calls.push(path);
    assert.equal(headers.apikey, 'test');
    assert.equal(init.redirect, 'error');
    if (path === '/rest/v1/rpc/devsuzon_api') {
      if (auth.databaseDown) throw new Error('unreachable');
      await db.query("select set_config('request.headers',$1,false)", [JSON.stringify(headers)]);
      const { operation, args } = JSON.parse(String(init.body));
      const result = await db.query<{ data: unknown }>('select public.devsuzon_api($1,$2) as data', [operation, JSON.stringify(args)]);
      return Response.json(result.rows[0]!.data);
    }
    assert(!headers['x-portfolio-key'], 'The Worker key must not reach Auth');
    if (path === '/auth/v1/token?grant_type=password') {
      if (auth.limited) return new Response('', { status: 429 });
      const data = JSON.parse(String(init.body));
      if (data.email !== account.email || data.password !== password) return Response.json({ error: 'Invalid credentials' }, { status: 400 });
      const token = crypto.randomUUID();
      const user = { ...account, ...auth.changes };
      sessions.set(token, user);
      return Response.json({ access_token: token, expires_in: 3600, user, refresh_token: 'do-not-expose' });
    }
    const token = headers.authorization!.slice(7);
    if (path === '/auth/v1/user') {
      if (auth.down) throw new Error('unreachable');
      if (!sessions.has(token) || auth.expired) return new Response('', { status: 401 });
      return Response.json({ ...sessions.get(token), ...auth.changes });
    }
    assert.equal(path, '/auth/v1/logout?scope=local');
    auth.revoked = sessions.delete(token);
    return new Response(null, { status: 204 });
  }
  globalThis.fetch = service;

  const count = async () => Number((await db.query<{ n: number }>('SELECT count(*) AS n FROM devsuzon.inquiries')).rows[0]!.n);
  return { env, db, auth, calls, service, credentials: { email: ownerEmail, password }, count };
}

export function formPost(path: string, fields: Record<string, string>, headers: Record<string, string> = {}, from = origin) {
  return new Request(origin + path, {
    method: 'POST', headers: { host: new URL(origin).host, 'x-forwarded-proto': 'https', origin: from, ...headers }, body: new URLSearchParams(fields),
  });
}
export const cookieOf = (response: Response) => response.headers.get('set-cookie')!.split(';')[0]!;
export const tokenOf = (response: Response) => cookieOf(response).split('=')[1]!;
