import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import { assertLocalEnv, assertLoopback, mergedEnv } from '../../scripts/local/config';

test('developer commands accept only plain loopback URLs', () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  expect(assertLoopback('http://127.0.0.1:54390', 54390).port).toBe('54390');
  for (const url of ['https://project.supabase.co', 'http://127.0.0.1.example.com:54390', 'http://localhost@evil.example:54390', 'http://u:p@127.0.0.1:54390',
    'https://127.0.0.1:54390', 'http://192.168.1.2:54390', 'http://0.0.0.0:54390', 'http://127.0.0.1:5432', 'file:///etc/hosts', ''])
    expect(() => assertLoopback(url, 54390), url).toThrow(/loopback/);
  expect(fetch).not.toHaveBeenCalled();
});

test('hosted values in the shell or an env file stop local commands', () => {
  const root = mkdtempSync(join(tmpdir(), 'devsuzon-env-'));
  writeFileSync(join(root, '.env.local'), 'SUPABASE_URL="https://project.supabase.co"\nVERCEL="1"\n');
  expect(() => assertLocalEnv(mergedEnv(root, {} as NodeJS.ProcessEnv))).toThrow();
  writeFileSync(join(root, '.env.local'), 'SUPABASE_URL=http://127.0.0.1:54390\n');
  expect(() => assertLocalEnv(mergedEnv(root, {} as NodeJS.ProcessEnv))).not.toThrow();
  expect(() => assertLocalEnv(mergedEnv(root, { SUPABASE_URL: 'https://project.supabase.co' } as unknown as NodeJS.ProcessEnv))).toThrow(/loopback/);
  expect(() => assertLocalEnv(mergedEnv(root, { VERCEL: '1' } as unknown as NodeJS.ProcessEnv))).toThrow();
});
