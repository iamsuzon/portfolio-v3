import { afterAll, expect, test, vi } from 'vitest';
import { handleAdminPost } from '@/lib/server/admin-post';
import { safeSection, verifySession } from '@/lib/server/auth';
import { cookieOf, createSupabase, formPost, tokenOf } from '../support/supabase';

const { env, db, auth, calls, credentials } = await createSupabase();
afterAll(() => db.close());
const post = (path: string, fields: Record<string, string> = {}, headers: Record<string, string> = {}, from?: string) =>
  handleAdminPost(path, formPost(path, fields, headers, from), env);
const login = (fields: Record<string, string> = credentials, headers = {}) => post('/admin/login', fields, headers);

test('only known sections are accepted as a return destination', () => {
  expect(safeSection('/admin/form')).toBe('/admin/form');
  expect(safeSection('/admin/google')).toBe('/admin/google');
  for (const value of ['https://example.com', '//other.example', '/admin/logout', '/admin/login', '/admin/form?x', null, undefined, ['/admin/form']])
    expect(safeSection(value as string)).toBe('/admin');
});

test('missing and invalid sessions are rejected, identity headers ignored', async () => {
  expect(await verifySession(env, undefined)).toBe(false);
  expect(await verifySession(env, 'invalid')).toBe(false);
  const identity = { 'oai-authenticated-user-id': 'owner', 'oai-authenticated-user-email': credentials.email };
  expect((await post('/admin/form', {}, identity)).status).toBe(401);
  expect((await post('/admin/google', {}, { cookie: '__Host-devsuzon=invalid' })).status).toBe(401);
});

test('refuses cross-origin, oversized, wrongly typed and unknown requests before any lookup', async () => {
  calls.length = 0;
  expect((await post('/admin/login', credentials, {}, 'https://other.example')).status).toBe(403);
  expect((await post('/admin/login', credentials, {}, 'http://site.example')).status).toBe(403);
  const noOrigin = formPost('/admin/login', credentials);
  noOrigin.headers.delete('origin');
  expect((await handleAdminPost('/admin/login', noOrigin, env)).status).toBe(403);
  expect((await post('/admin/login', credentials, { 'content-type': 'application/json' })).status).toBe(403);
  expect((await post('/admin/form', { title: 'x'.repeat(30000) })).status).toBe(403);
  expect((await post('/admin')).status).toBe(403);
  expect((await post('/admin/other')).status).toBe(404);
  expect((await handleAdminPost('/admin/login', formPost('/admin/login', credentials), { ...env, INBOX_OWNER_EMAIL: '' })).status).toBe(404);
  expect(calls).toEqual([]);
});

test('rejects wrong credentials, closed enrollment and rate limits', async () => {
  expect((await login({ ...credentials, mode: 'setup' })).status).toBe(401);
  expect((await login({ ...credentials, email: 'someone@example.org' })).status).toBe(401);
  expect((await login({ ...credentials, password: 'wrong' })).status).toBe(401);
  expect((await login({ ...credentials, password: 'x'.repeat(73) })).status).toBe(401);
  auth.limited = true;
  expect((await login()).status).toBe(429);
  auth.limited = false;
});

test('failures are readable without JavaScript and structured for the enhanced form', async () => {
  const plain = await login({ ...credentials, password: 'wrong', next: '/admin/form' });
  const html = await plain.text();
  expect(html).toContain('Check your email address and password and try again.');
  expect(html).toContain('/admin/login?next=%2Fadmin%2Fform');
  expect(html).not.toMatch(/<script/i);
  expect(html).not.toContain(credentials.email);
  expect(plain.headers.get('cache-control')).toMatch(/no-store/);
  expect(plain.headers.get('content-security-policy')).toMatch(/default-src 'none'/);
  const enhanced = await login({ ...credentials, password: 'wrong' }, { accept: 'application/json' });
  expect(enhanced.status).toBe(401);
  expect(await enhanced.json()).toEqual({ ok: false, message: 'Check your email address and password and try again.' });
});

test('a session lasts an hour at most, is replaced by a new login and ends on logout', async () => {
  const first = await login({ ...credentials, email: credentials.email.toUpperCase(), next: '/admin/form' });
  expect(first.status).toBe(303);
  expect(first.headers.get('location')).toBe('/admin/form');
  expect(first.headers.get('set-cookie')).toMatch(/^__Host-devsuzon=[^;]+; Secure; HttpOnly; SameSite=Lax; Path=\/; Max-Age=3600$/);
  expect(first.headers.get('set-cookie')).not.toContain('do-not-expose');
  expect(await verifySession(env, tokenOf(first))).toBe(true);
  const stored = (await db.query<{ value: Record<string, unknown> }>("select value from devsuzon.settings where key='admin'")).rows[0]!.value;
  expect(JSON.stringify(stored)).not.toContain(tokenOf(first));

  for (const changes of [{ id: 'different' }, { email: 'different@example.org' }, { email_confirmed_at: null },
    { app_metadata: {}, user_metadata: { devsuzon_admin: true } }, { is_anonymous: true }]) {
    auth.changes = changes;
    expect((await login()).status).toBe(401);
    expect(await verifySession(env, tokenOf(first))).toBe(false);
    expect((await post('/admin/google', {}, { cookie: cookieOf(first) })).status).toBe(401);
  }
  auth.changes = {};
  auth.down = true;
  await expect(verifySession(env, tokenOf(first))).rejects.toThrow();
  expect((await post('/admin/form', {}, { cookie: cookieOf(first) })).status).toBe(503);
  auth.down = false;
  auth.expired = true;
  expect(await verifySession(env, tokenOf(first))).toBe(false);
  auth.expired = false;

  const second = await login({ ...credentials, next: '//other.example' }, { accept: 'application/json' });
  expect(second.status).toBe(200);
  expect(await second.clone().json()).toEqual({ ok: true, location: '/admin' });
  expect(await verifySession(env, tokenOf(first))).toBe(false);
  expect(await verifySession(env, tokenOf(second))).toBe(true);

  const now = Date.now();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(now + 3600001);
  expect(await verifySession(env, tokenOf(second))).toBe(false);
  clock.mockRestore();

  // A stale cookie cannot end the current session.
  await post('/admin/logout', {}, { cookie: cookieOf(first) });
  expect(await verifySession(env, tokenOf(second))).toBe(true);
  const logout = await post('/admin/logout', {}, { cookie: cookieOf(second) });
  expect(logout.status).toBe(303);
  expect(logout.headers.get('location')).toBe('/admin/login');
  expect(logout.headers.get('set-cookie')).toMatch(/Max-Age=0/);
  expect(auth.revoked).toBe(true);
  expect(await verifySession(env, tokenOf(second))).toBe(false);
  expect((await post('/admin/form', {}, { cookie: cookieOf(second) })).status).toBe(401);
  const kept = (await db.query<{ value: Record<string, unknown> }>("select value from devsuzon.settings where key='admin'")).rows[0]!.value;
  expect(Object.keys(kept)).toEqual(['id']);
});

test('an unpinned administrator cannot sign in', async () => {
  await db.query("update devsuzon.settings set value='{}' where key='admin'");
  expect((await login()).status).toBe(503);
});
