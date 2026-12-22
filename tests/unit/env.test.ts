import { expect, test, vi } from 'vitest';
import { readEnv } from '@/lib/server/env';
import { googleFetch } from '@/lib/server/google-transport';

const local = { NODE_ENV: 'development', SUPABASE_URL: 'http://127.0.0.1:54390' };

test('accepts loopback destinations outside hosting', () => {
  for (const url of ['http://127.0.0.1:54390', 'http://localhost:1234', 'http://[::1]:1234'])
    expect(readEnv({ ...local, SUPABASE_URL: url }).SUPABASE_URL).toBe(url);
});

test('rejects every remote destination outside hosting before any request', () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  for (const url of ['https://project.supabase.co', 'http://127.0.0.1.example.com', 'http://localhost@evil.example', 'http://user:pw@localhost:1',
    'http://10.0.0.1:54390', 'http://0.0.0.0:54390', 'https://localhost.evil.example', 'not a url'])
    for (const extra of [{}, { VERCEL: '1' }, { NODE_ENV: 'production' }])
      expect(() => readEnv({ ...local, ...extra, SUPABASE_URL: url }), url).toThrow(/loopback/);
  expect(fetch).not.toHaveBeenCalled();
});

test('allows the hosted project only in a hosted production build', () => {
  const hosted = { NODE_ENV: 'production', SUPABASE_URL: 'https://project.supabase.co' };
  expect(readEnv({ ...hosted, VERCEL: '1', VERCEL_ENV: 'production' }).delivery).toBe('live');
  // A preview must never write to the production inbox by accident.
  const preview = { ...hosted, VERCEL: '1', VERCEL_ENV: 'preview' };
  expect(() => readEnv(preview)).toThrow(/preview/i);
  expect(readEnv({ ...preview, PREVIEW_DATABASE: 'separate' }).delivery).toBe('disabled');
  expect(readEnv({ ...hosted, DEPLOYMENT_TARGET: 'hosted' }).delivery).toBe('live');
  expect(() => readEnv({ ...hosted, VERCEL: '1', SUPABASE_URL: 'http://project.supabase.co' })).toThrow();
});

test('missing settings are empty and Google stays disabled by default', () => {
  const env = readEnv({ NODE_ENV: 'production' });
  expect(env.SUPABASE_URL).toBe('');
  expect(env.delivery).toBe('disabled');
  expect(readEnv(local).delivery).toBe('disabled');
  expect(readEnv({ ...local, GOOGLE_DELIVERY: 'live' }).delivery).toBe('disabled');
  expect(readEnv({ ...local, GOOGLE_DELIVERY: 'simulated' }).delivery).toBe('simulated');
});

test('disabled and simulated delivery never open a connection, even with a signing secret', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  const url = 'https://script.google.com/macros/s/' + 'a'.repeat(30) + '/exec';
  const base = { ...readEnv(local), GMAIL_SIGNING_SECRET: 'a-real-looking-secret', INBOX_OWNER_EMAIL: 'owner@example.com' };
  const init = { method: 'POST', body: JSON.stringify({ payload: '{}', signature: 'x' }) };
  await expect(googleFetch({ ...base, delivery: 'disabled' }, url, init)).rejects.toThrow();
  await googleFetch({ ...base, delivery: 'simulated' }, url, init);
  expect(fetch).not.toHaveBeenCalled();
});
