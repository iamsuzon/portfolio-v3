import { NextRequest } from 'next/server';
import { expect, test } from 'vitest';
import { proxy } from '@/proxy';

const run = (path: string, method = 'GET') => proxy(new NextRequest('http://localhost:3000' + path, { method }));

test('retired and internal routes are never reachable', async () => {
  for (const path of ['/inbox', '/inbox/', '/inbox/gmail', '/inbox/gmail/', '/api/internal/admin/form', '/api/internal/admin/login'])
    for (const method of ['GET', 'POST']) {
      const response = await run(path, method);
      expect(response.status, method + ' ' + path).toBe(404);
      expect(response.headers.get('cache-control')).toMatch(/no-store/);
    }
});

test('admin writes go to the internal handler and other methods are refused', async () => {
  for (const name of ['login', 'form', 'google'])
    expect((await run('/admin/' + name, 'POST')).headers.get('x-middleware-rewrite')).toContain('/api/internal/admin/' + name);
  expect((await run('/admin', 'POST')).status).toBe(403);
  for (const method of ['PUT', 'DELETE', 'PATCH']) expect((await run('/admin/form', method)).status).toBe(405);
});

test('admin pages get a fresh nonce policy and are never cached', async () => {
  const policy = async () => (await run('/admin/form')).headers.get('content-security-policy')!;
  const first = await policy();
  for (const part of ["default-src 'none'", "form-action 'self'", "frame-ancestors 'none'", "base-uri 'none'", "script-src 'self' 'nonce-"]) expect(first).toContain(part);
  expect(first).not.toMatch(/script-src[^;]*unsafe-inline/);
  expect(await policy()).not.toBe(first);
  const response = await run('/admin');
  expect(response.headers.get('cache-control')).toMatch(/no-store/);
  expect(response.headers.get('referrer-policy')).toBe('same-origin');
});
