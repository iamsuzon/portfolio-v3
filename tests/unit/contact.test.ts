import { afterAll, expect, test } from 'vitest';
import { handleAdminPost } from '@/lib/server/admin-post';
import { loadInbox } from '@/lib/server/admin-data';
import { handleContact } from '@/lib/server/contact';
import { formConfig, formDefaults, publicFormConfig } from '@/lib/server/form-config';
import type { AppEnv } from '@/lib/server/env';
import { cookieOf, createSupabase, formPost, origin } from '../support/supabase';

const { env, db, auth, credentials, count } = await createSupabase();
afterAll(() => db.close());
const lead = {
  requestId: crypto.randomUUID(), name: 'Sam <strong>Test</strong>', email: 'sam+hello@example.com',
  topic: 'Technical leadership', message: 'Launch in July.\n<script>alert(1)</script> مرحبًا',
};
const submit = (changes: object = {}, headers: Record<string, string> = {}, bindings: AppEnv = env) =>
  handleContact(new Request(origin + '/api/contact', {
    method: 'POST', headers: { host: 'site.example', 'x-forwarded-proto': 'https', 'Content-Type': 'application/json', origin, ...headers },
    body: JSON.stringify({ ...lead, ...changes }),
  }), bindings, () => { throw new Error('No notification expected'); });
const fresh = () => ({ requestId: crypto.randomUUID() });

test('validates every field, format, origin and size on the server', async () => {
  for (const invalid of [{ name: ' ' }, { name: 'a'.repeat(81) }, { name: 'a\nb' }, { message: '\n' }, { message: 'x'.repeat(1101) }, { message: 'a\0b' },
    { email: 'invalid' }, { topic: 'Invalid' }, { email: 'a@b.c\nBCC:test' }, { message: [] }, { requestId: 'short' }])
    expect((await submit(invalid)).status, JSON.stringify(invalid)).toBe(400);
  expect((await submit({ message: 'x'.repeat(50000) })).status).toBe(413);
  expect((await submit({}, { origin: 'https://other.example' })).status).toBe(403);
  expect((await submit({}, { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
  expect((await submit({}, { 'content-type': 'text/plain' })).status).toBe(415);
  const broken = new Request(origin + '/api/contact', { method: 'POST', headers: { host: 'site.example', 'content-type': 'application/json' }, body: '{' });
  expect((await handleContact(broken, env, () => {})).status).toBe(400);
  expect((await submit({}, {}, { ...env, SUPABASE_URL: '' })).status).toBe(503);
  expect(await count()).toBe(0);
});

test('saves once, treats an unchanged retry as success and refuses a conflicting one', async () => {
  expect((await submit()).status).toBe(201);
  const retry = await submit();
  expect(await retry.json()).toEqual({ ok: true, message: formDefaults.confirmation });
  expect(retry.headers.get('cache-control')).toMatch(/no-store/);
  expect((await submit({ message: 'Different text' })).status).toBe(429);
  expect(await count()).toBe(1);
  expect((await db.query<{ message: string }>('SELECT message FROM devsuzon.inquiries')).rows[0]!.message).toBe(lead.message);
});

test('limits each address to five new submissions in ten minutes', async () => {
  for (let i = 0; i < 4; i++) expect((await submit(fresh())).status).toBe(201);
  expect((await submit(fresh())).status).toBe(429);
  expect((await submit({ ...fresh(), email: lead.email.toUpperCase() })).status).toBe(429);
  expect((await submit()).status).toBe(201);
  expect(await count()).toBe(5);
});

test('works as a plain form without JavaScript', async () => {
  const response = await handleContact(formPost('/api/contact', { ...lead, requestId: '', email: 'different@example.org' }), env, () => {});
  expect(response.status).toBe(201);
  expect(response.headers.get('content-type')).toMatch(/text\/html/);
  const html = await response.text();
  expect(html).toContain('Message sent');
  expect(html).toContain('href="/#contact"');
  expect(html).not.toMatch(/<script/i);
  const failed = await handleContact(formPost('/api/contact', { ...lead, name: '' }), env, () => {});
  expect(failed.status).toBe(400);
  expect(await failed.text()).toContain('Message not sent');
});

test('pages the inbox twenty at a time', async () => {
  for (let i = 0; i < 20; i++) await submit({ ...fresh(), email: `sender${i}@example.com` });
  const latest = await loadInbox(env, null);
  expect(latest).toMatchObject({ count: 26, older: 7, before: null, formEnabled: true, gmailOn: false });
  expect(latest.rows).toHaveLength(20);
  const older = await loadInbox(env, 7);
  expect(older.rows).toHaveLength(6);
  expect(older.older).toBeNull();
});

test('form settings are validated, saved and applied to new submissions', async () => {
  const cookie = cookieOf(await handleAdminPost('/admin/login', formPost('/admin/login', credentials), env));
  const config: Record<string, string> = {
    enabled: 'on', title: 'Something <b>new</b>', label: 'Reach out', intro: 'Say hello & share your idea.',
    placeholder: 'Tell us "everything"', confirmation: 'Thanks for <writing>!', limit: '100', topics: 'Special\r\nOther service\nSpecial',
  };
  const save = (values: Record<string, string>, headers: Record<string, string> = { cookie }) => handleAdminPost('/admin/form', formPost('/admin/form', values, headers), env);
  expect((await save(config, {})).status).toBe(401);
  const invalidSettings: Record<string, string>[] = [{ topics: '' }, { topics: 'A'.repeat(61) }, { topics: Array.from({ length: 13 }, (_, i) => 'T' + i).join('\n') },
    { limit: '99' }, { limit: '2501' }, { limit: 'abc' }, { limit: '100.5' }, { label: ' ' }, { title: 'x'.repeat(61) }];
  for (const invalid of invalidSettings) {
    expect((await save({ ...config, ...invalid })).status, JSON.stringify(invalid)).toBe(400);
    expect((await formConfig(env)).title).toBe(formDefaults.title);
  }
  const saved = await save(config);
  expect(saved.status).toBe(303);
  expect(saved.headers.get('location')).toBe('/admin/form?saved=1');
  expect(await formConfig(env)).toEqual({ enabled: true, title: config.title, label: config.label, intro: config.intro,
    placeholder: config.placeholder, confirmation: config.confirmation, limit: 100, topics: ['Special', 'Other service'] });

  const visitor = { ...fresh(), email: 'new@example.org' };
  expect((await submit(visitor)).status).toBe(400);
  expect((await submit({ ...visitor, topic: 'Special', message: 'x'.repeat(101) })).status).toBe(400);
  const success = await submit({ ...visitor, topic: 'Special' });
  expect(success.status).toBe(201);
  // JSON carries plain text because the client renders it as text.
  expect((await success.json()).message).toBe(config.confirmation);
  const plain = await handleContact(formPost('/api/contact', { ...lead, requestId: '', topic: 'Special', email: 'plain@example.org' }), env, () => {});
  expect(await plain.text()).toContain('Thanks for &lt;writing&gt;!');

  delete config.enabled;
  expect((await save(config)).status).toBe(303);
  expect((await publicFormConfig(env)).enabled).toBe(false);
  expect((await submit({ ...fresh(), topic: 'Special' })).status).toBe(403);
  expect(await count()).toBe(28);
});

test('the homepage configuration falls back when the database is unreachable', async () => {
  auth.databaseDown = true;
  expect(await publicFormConfig(env)).toEqual({ ...formDefaults, enabled: false });
  await expect(formConfig(env)).rejects.toThrow();
  expect((await submit(fresh())).status).toBe(503);
  auth.databaseDown = false;
});
