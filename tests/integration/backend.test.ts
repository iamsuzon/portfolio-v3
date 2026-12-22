// The application's real server code over HTTP against the local backend. Everything is in memory or a temp folder.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { startBackend } from '../../scripts/local/backend';
import { handleAdminPost } from '@/lib/server/admin-post';
import { loadInbox } from '@/lib/server/admin-data';
import { verifySession } from '@/lib/server/auth';
import { handleContact } from '@/lib/server/contact';
import { database } from '@/lib/server/database';
import { formConfig } from '@/lib/server/form-config';
import type { AppEnv } from '@/lib/server/env';
import { formPost, tokenOf, cookieOf } from '../support/supabase';

const options = { dataDir: mkdtempSync(join(tmpdir(), 'devsuzon-db-')), port: 0, workerKey: crypto.randomUUID(), publishableKey: 'sb_publishable_test',
  ownerEmail: 'owner@example.com', ownerPassword: crypto.randomUUID() };
let backend = await startBackend(options);
afterAll(() => backend.close());
const env = (): AppEnv => ({ SUPABASE_URL: backend.url, SUPABASE_PUBLISHABLE_KEY: options.publishableKey, SUPABASE_WORKER_KEY: options.workerKey,
  INBOX_OWNER_EMAIL: options.ownerEmail, GMAIL_SIGNING_SECRET: 'test-only', delivery: 'simulated' });
const signIn = (password = options.ownerPassword) => handleAdminPost('/admin/login', formPost('/admin/login', { email: options.ownerEmail, password }), env());
const rpc = (headers: Record<string, string>, operation = 'list') => fetch(backend.url + '/rest/v1/rpc/devsuzon_api', {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ operation, args: {} }) });

test('the RPC needs the exact Worker key and the tables stay private', async () => {
  const apikey = options.publishableKey;
  expect((await rpc({ apikey, 'x-portfolio-key': options.workerKey })).status).toBe(200);
  expect((await rpc({ apikey })).status).toBe(401);
  expect((await rpc({ apikey, 'x-portfolio-key': 'wrong' })).status).toBe(401);
  expect((await rpc({ 'x-portfolio-key': options.workerKey })).status).toBe(401);
  expect((await rpc({ apikey, 'x-portfolio-key': options.workerKey }, 'nope')).status).toBe(400);
  for (const path of ['/rest/v1/inquiries', '/rest/v1/settings', '/auth/v1/signup', '/auth/v1/admin/users'])
    expect((await fetch(backend.url + path, { method: 'POST', headers: { apikey }, body: '{}' })).status, path).toBe(404);
});

test('signs in, persists an inquiry with delivery state, and survives a restart without reseeding', async () => {
  expect((await signIn('wrong')).status).toBe(401);
  const login = await signIn();
  expect(login.status).toBe(303);
  expect(await verifySession(env(), tokenOf(login))).toBe(true);
  const headers = { cookie: cookieOf(login) };
  expect((await handleAdminPost('/admin/google', formPost('/admin/google', { deployment: 'https://script.google.com/macros/s/simulated-reject-deployment/exec' }, headers), env())).status).toBe(422);
  const paired = 'https://script.google.com/macros/s/simulated-ok-deployment/exec';
  expect((await handleAdminPost('/admin/google', formPost('/admin/google', { deployment: paired }, headers), env())).status).toBe(303);
  await database(env(), 'save', { key: 'google', value: { owner: options.ownerEmail, deployment: 'simulated-reject-deployment' } });

  const jobs: Promise<void>[] = [];
  const lead = { requestId: crypto.randomUUID(), name: 'Integration', email: 'visitor@example.com', topic: 'Something else', message: 'Saved locally' };
  const send = () => handleContact(formPost('/api/contact', lead), env(), job => { jobs.push(job()); });
  expect((await send()).status).toBe(201);
  expect((await send()).status).toBe(201);
  await Promise.all(jobs);
  expect((await loadInbox(env(), null)).rows).toMatchObject([{ name: 'Integration', notification: 'unconfirmed' }]);

  const config = { ...(await formConfig(env())), title: 'Kept across restarts' };
  await database(env(), 'save', { key: 'form', value: config });
  await backend.close();
  backend = await startBackend({ ...options, ownerPassword: 'a different seed password' });
  expect((await formConfig(env())).title).toBe('Kept across restarts');
  expect(await verifySession(env(), tokenOf(login))).toBe(true);
  expect((await loadInbox(env(), null)).count).toBe(1);

  const second = await signIn();
  expect(second.status).toBe(303);
  expect(await verifySession(env(), tokenOf(login))).toBe(false);
  expect((await handleAdminPost('/admin/logout', formPost('/admin/logout', {}, { cookie: cookieOf(second) }), env())).status).toBe(303);
  expect(await verifySession(env(), tokenOf(second))).toBe(false);
  // Supabase Auth has revoked the token too, not just the portfolio's fingerprint.
  expect((await fetch(backend.url + '/auth/v1/user', { headers: { apikey: options.publishableKey, authorization: 'Bearer ' + tokenOf(second) } })).status).toBe(401);
});
