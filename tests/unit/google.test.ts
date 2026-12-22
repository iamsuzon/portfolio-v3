// Runs the exact Apps Script shown to the owner against the application's delivery code.
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterAll, expect, test } from 'vitest';
import { handleAdminPost } from '@/lib/server/admin-post';
import { handleContact } from '@/lib/server/contact';
import { appsScript, googleConfig, googleDelivery, pairingKey } from '@/lib/server/google';
import { cookieOf, createSupabase, formPost, origin, ownerEmail } from '../support/supabase';

const { env, db, service, credentials } = await createSupabase({ GMAIL_SIGNING_SECRET: crypto.randomUUID(), delivery: 'live' });
afterAll(() => db.close());
const cookie = cookieOf(await handleAdminPost('/admin/login', formPost('/admin/login', credentials), env));
const url = 'https://script.google.com/macros/s/' + 'abcde_1-'.repeat(5) + '/exec';
const settings = (fields: Record<string, string> = { deployment: url }, headers: Record<string, string> = { cookie }, from?: string) =>
  handleAdminPost('/admin/google', formPost('/admin/google', fields, headers, from), env);
const lead = { requestId: crypto.randomUUID(), name: 'Test বাংলা', topic: 'Technical leadership',
  message: 'Line 1\nLine 2 <b>Hello</b> 👋', email: 'client+test@example.org', to: 'wrong@example.com' };
const jobs: (() => Promise<void>)[] = [];
const submit = (fields: object = {}) => handleContact(new Request(origin + '/api/contact', {
  method: 'POST', headers: { 'content-type': 'application/json', origin, host: 'site.example', 'x-forwarded-proto': 'https' }, body: JSON.stringify({ ...lead, ...fields }),
}), env, job => { jobs.push(job); });
const flush = async () => { for (const job of jobs.splice(0)) await job(); };
const fresh = () => ({ requestId: crypto.randomUUID() });

interface Mail { to: string; subject: string; body: string; replyTo?: string }
let calls = 0, mode = 'ok', receipt = '', envelope = { payload: '', signature: '' };
const sent: Mail[] = [], cache = new Map<string, string>();
const script = await appsScript(env), key = await pairingKey(env);
const runScript = runInNewContext(script + '\ndoPost', {
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (content: string) => ({ content, setMimeType() { return this; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => k === 'PORTFOLIO_KEY' ? key : null }) },
  Utilities: { Charset: { UTF_8: 'UTF-8' }, computeHmacSha256Signature: (text: string, secret: string) => createHmac('sha256', secret).update(text).digest(), base64Encode: (b: Buffer) => b.toString('base64') },
  MailApp: { sendEmail: (mail: Mail) => sent.push(mail) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  CacheService: { getScriptCache: () => ({ get: (k: string) => cache.get(k), put: (k: string, v: string) => cache.set(k, v) }) },
}) as (event: object) => { content: string };

globalThis.fetch = async (input, init) => {
  const target = String(input);
  if (target.startsWith(env.SUPABASE_URL)) return service(target, init);
  calls++;
  if (target === 'https://script.googleusercontent.com/macros/echo?token=123') {
    expect(init?.body).toBeUndefined();
    if (mode === 'lost') { mode = 'ok'; throw new Error('lost reply'); }
    return new Response(receipt);
  }
  expect(target).toBe(url);
  expect(init?.redirect).toBe('manual');
  if (mode === 'reject') return new Response('', { status: 403 });
  if (mode === 'forged') return Response.json({ ok: true, receipt: 'not a signed receipt' });
  if (mode === 'redirect') return Response.redirect('https://elsewhere.example.org', 302);
  envelope = JSON.parse(String(init?.body));
  receipt = runScript({ postData: { contents: init?.body } }).content;
  return Response.redirect('https://script.googleusercontent.com/macros/echo?token=123', 302);
};

test('the owner sees the checked-in script and a key derived from the root secret', () => {
  expect(script).toBe(readFileSync('google/Code.gs', 'utf8').replace('__OWNER_EMAIL__', JSON.stringify(ownerEmail)));
  expect(key).toBe(createHmac('sha256', env.GMAIL_SIGNING_SECRET).update('devsuzon-mail-v1:' + ownerEmail).digest('base64'));
  expect(key).not.toContain(env.GMAIL_SIGNING_SECRET);
});

test('pairing needs the owner, a real Google URL and a signed receipt', async () => {
  expect((await settings(undefined, {})).status).toBe(401);
  expect((await settings(undefined, undefined, 'https://elsewhere.example.org')).status).toBe(403);
  expect((await settings({ deployment: url.replace('google.com', 'google.com.example') })).status).toBe(422);
  expect((await submit(fresh())).status).toBe(201);
  await flush();
  expect(calls).toBe(0);
  for (mode of ['reject', 'redirect', 'forged']) expect((await settings()).status).toBe(422);
  expect(await googleConfig(env)).toBeNull();
  mode = 'ok';
  expect((await settings()).status).toBe(303);
  expect(sent).toHaveLength(1);
  expect(sent[0]!.to).toBe(ownerEmail);
  expect(sent[0]!.subject).toMatch(/connected/);
});

test('a new inquiry is forwarded once to the fixed owner with the visitor as Reply-To', async () => {
  expect((await submit()).status).toBe(201);
  await flush();
  expect(sent).toHaveLength(2);
  expect(sent[1]).toMatchObject({ to: ownerEmail, replyTo: lead.email });
  for (const text of [lead.name, lead.message]) expect(sent[1]!.body).toContain(text);
  expect(sent[1]!.subject).toContain(lead.topic);
  expect((await submit()).status).toBe(201);
  await flush();
  expect(sent).toHaveLength(2);
  const forged = { ...envelope, payload: envelope.payload.replace('Line 1', 'Not authorized') };
  expect(JSON.parse(runScript({ postData: { contents: JSON.stringify(forged) } }).content).ok).toBe(false);
});

test('a lost reply is retried with the same ID and a rejection leaves the inquiry saved', async () => {
  mode = 'lost';
  expect((await submit(fresh())).status).toBe(201);
  await flush();
  expect(sent).toHaveLength(3);
  mode = 'reject';
  expect((await submit(fresh())).status).toBe(201);
  await flush();
  expect(sent).toHaveLength(3);
  const rows = await db.query<{ notification: string | null }>('SELECT notification FROM devsuzon.inquiries ORDER BY id');
  expect(rows.rows.map(row => row.notification)).toEqual([null, 'accepted', 'accepted', 'unconfirmed']);
  mode = 'ok';
});

test('pause, resume, test and disconnect', async () => {
  const before = calls;
  expect((await settings({ action: 'pause' }, {})).status).toBe(401);
  expect((await settings({ action: 'pause' })).status).toBe(303);
  expect((await googleConfig(env))!.paused).toBe(true);
  await submit({ ...fresh(), email: 'paused@example.org' });
  await flush();
  expect(calls).toBe(before);
  expect((await settings({ action: 'resume' })).status).toBe(303);
  expect((await googleConfig(env))!.paused).toBe(false);
  const tested = await settings({ action: 'test' });
  expect(tested.headers.get('location')).toBe('/admin/google?tested=1');
  expect(sent).toHaveLength(4);
  await submit({ ...fresh(), email: 'resumed@example.org' });
  await flush();
  expect(sent).toHaveLength(5);
  expect((await settings({ action: 'disconnect' })).status).toBe(303);
  expect(await googleConfig(env)).toBeNull();
  const previous = calls;
  await submit(fresh());
  await flush();
  expect(calls).toBe(previous);
});

test('the simulated transport covers success, rejection and one transient failure offline', async () => {
  const before = calls, simulated = { ...env, delivery: 'simulated' as const };
  const id = () => ({ test: true, id: crypto.randomUUID() });
  expect(await googleDelivery(simulated, 'simulated-ok-deployment', id())).toBe(true);
  expect(await googleDelivery(simulated, 'simulated-flaky-deployment', id())).toBe(true);
  expect(await googleDelivery(simulated, 'simulated-reject-deployment', id())).toBe(false);
  expect(await googleDelivery({ ...env, delivery: 'disabled' }, 'simulated-ok-deployment', id())).toBe(false);
  expect(calls).toBe(before);
});
