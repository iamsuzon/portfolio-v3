// Synthetic data only. The isolated backend is discarded after the run.
import { readFileSync } from 'node:fs';
import type { Browser, Page } from '@playwright/test';
import { expect, test } from './support';

test.describe.configure({ mode: 'serial' });
const file = process.env.E2E_LOGIN_FILE;
const login = JSON.parse(file ? readFileSync(file, 'utf8') : '{}') as { email: string; password: string };
let cookies: Awaited<ReturnType<ReturnType<Page['context']>['cookies']>> = [];
const deployment = (name: string) => `https://script.google.com/macros/s/simulated-${name}-deployment/exec`;

async function signIn(page: Page, password = login.password) {
  await page.fill('#email', login.email);
  await page.fill('#password', password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
async function send(page: Page, message: string, email = 'visitor@example.com') {
  await page.goto('/');
  await page.fill('#name', 'Test <b>visitor</b>');
  await page.fill('#reply-email', email);
  await page.fill('#message', message);
  await page.click('#send-brief');
}
test.beforeEach(async ({ context }) => { if (cookies.length) await context.addCookies(cookies); });

test('protected pages ask for a sign in and return to the requested section', async ({ page, watch }) => {
  watch.allow.push(/401/);
  await page.goto('/admin/form');
  await expect(page).toHaveURL('/admin/login?next=%2Fadmin%2Fform');
  await signIn(page, 'wrong password');
  await expect(page.getByText('Check your email address and password and try again.')).toBeVisible();
  await expect(page.locator('#email')).toHaveValue(login.email);
  await signIn(page);
  await expect(page).toHaveURL('/admin/form');
  cookies = await page.context().cookies();
  expect(cookies).toHaveLength(1);
  expect(cookies[0]).toMatchObject({ name: '__Host-devsuzon', secure: true, httpOnly: true, sameSite: 'Lax', path: '/' });
  expect(cookies[0]!.expires * 1000 - Date.now()).toBeLessThanOrEqual(3600_000);
  expect(await page.evaluate(() => document.cookie)).toBe('');
  const response = await page.goto('/admin');
  expect(response!.headers()['cache-control']).toMatch(/no-store/);
  expect(response!.headers()['content-security-policy']).toContain("default-src 'none'");
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/);
});

test('a visitor message is saved once and shown escaped', async ({ page }) => {
  await send(page, 'First line\n<script>alert(1)</script>');
  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeFocused();
  await page.getByRole('button', { name: 'Send another message' }).click();
  await expect(page.locator('#name')).toBeFocused();
  await page.goto('/admin');
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('article')).toContainText('<script>alert(1)</script>');
  await expect(page.locator('article h3')).toHaveText('Test <b>visitor</b>');
});

test('duplicate requests and the sender limit', async ({ request }) => {
  const data = { requestId: crypto.randomUUID(), name: 'Repeat', email: 'repeat@example.com', topic: 'Something else', message: 'Same message' };
  const post = (extra = {}) => request.post('/api/contact', { data: { ...data, ...extra } }).then(response => response.status());
  expect(await post()).toBe(201);
  expect(await post()).toBe(201);
  expect(await post({ message: 'Changed' })).toBe(429);
  for (let i = 0; i < 4; i++) expect(await post({ requestId: crypto.randomUUID() })).toBe(201);
  expect(await post({ requestId: crypto.randomUUID() })).toBe(429);
  for (let i = 0; i < 18; i++) expect(await post({ requestId: crypto.randomUUID(), email: `page${i}@example.com` })).toBe(201);
});

test('the inbox is paged', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.locator('.admin-stats strong').first()).toHaveText('24');
  await expect(page.locator('article')).toHaveCount(20);
  await page.getByRole('link', { name: 'Older messages' }).click();
  await expect(page.locator('article')).toHaveCount(4);
  await page.getByRole('link', { name: 'Latest messages' }).click();
  await expect(page.locator('article')).toHaveCount(20);
});

test('form settings change the live form, and pausing closes it', async ({ page, watch }) => {
  watch.allow.push(/400/);
  await page.goto('/admin/form');
  await page.fill('#title', 'Tell me <more>');
  await page.fill('#topics', 'A'.repeat(61));
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Check the text fields, topic lengths and character limit.')).toBeVisible();
  await expect(page.locator('#title')).toHaveValue('Tell me <more>');
  await page.fill('#topics', 'Special\nOther');
  await page.fill('#limit', '150');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your changes are live.')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('#brief-fields h3')).toHaveText('Tell me <more>');
  await expect(page.locator('#message')).toHaveAttribute('maxlength', '150');
  await expect(page.locator('#topic option')).toHaveText(['Special', 'Other']);
  await page.goto('/admin/form');
  await page.locator('[name=enabled]').uncheck();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your changes are live.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText('Inquiries paused')).toBeVisible();
  await expect(page.locator('#brief-fields')).toBeHidden();
  await page.goto('/admin/form');
  await page.locator('[name=enabled]').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your changes are live.')).toBeVisible();
});

test('simulated Google delivery: failure, pairing, test, pause, resume and disconnect', async ({ page, watch }) => {
  watch.allow.push(/422/);
  await page.goto('/admin/google');
  await expect(page.getByRole('button', { name: 'Copy script' })).toBeVisible();
  await page.fill('#deployment', deployment('reject'));
  await page.getByRole('button', { name: 'Connect and send test' }).click();
  await expect(page.getByText('Connection unconfirmed.')).toBeVisible();
  await page.fill('#deployment', deployment('flaky'));
  await page.getByRole('button', { name: 'Connect and send test' }).click();
  await expect(page.getByText('Google accepted your test email.')).toBeVisible();
  await expect(page.getByText('Notifications on')).toBeVisible();
  await send(page, 'Forward me', 'forward@example.com');
  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();
  await expect.poll(async () => { await page.goto('/admin'); return page.locator('article').first().innerText(); }).toContain('Google accepted the email.');
  await page.goto('/admin/google');
  await page.getByRole('button', { name: 'Pause notifications' }).click();
  await expect(page.getByText('Notifications paused')).toBeVisible();
  await page.getByRole('button', { name: 'Resume notifications' }).click();
  await expect(page.getByText('Notifications on')).toBeVisible();
  await page.getByRole('button', { name: 'Send test' }).first().click();
  await expect(page.getByText('Google accepted your test email.')).toBeVisible();
  await page.getByRole('button', { name: 'Disconnect Google' }).click();
  await expect(page.getByRole('heading', { name: 'Connect Gmail' })).toBeVisible();
});

test('forms work without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://localhost:3310' });
  await context.addCookies(cookies);
  const page = await context.newPage();
  await page.goto('/');
  await page.fill('#name', 'No script');
  await page.fill('#reply-email', 'noscript@example.com');
  await page.fill('#message', 'Plain form');
  await page.click('#send-brief');
  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to portfolio' }).click();
  await expect(page).toHaveURL('/#contact');
  await page.goto('/admin/form');
  await page.fill('#label', 'Send it');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL('/admin/form?saved=1');
  await page.goto('/admin/login');
  await expect(page).toHaveURL('/admin');
  await context.close();
});

test('unauthorized and cross-site writes are refused', async ({ browser }: { browser: Browser }) => {
  const context = await browser.newContext({ baseURL: 'http://localhost:3310' });
  const post = (path: string, origin?: string) => context.request.post(path, { form: { title: 'x' }, headers: origin ? { origin } : {} }).then(response => response.status());
  expect(await post('/admin/form', 'http://localhost:3310')).toBe(401);
  expect(await post('/admin/form', 'https://evil.example')).toBe(403);
  expect(await post('/admin/form')).toBe(403);
  expect(await post('/admin/logout', 'https://evil.example')).toBe(403);
  await context.close();
});

test('a new sign in replaces the session, and signing out ends it', async ({ page, browser }) => {
  const other = await browser.newContext({ baseURL: 'http://localhost:3310' }), second = await other.newPage();
  await second.goto('/admin/login?next=https://evil.example');
  await signIn(second);
  await expect(second).toHaveURL('/admin');
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
  const active = await other.cookies();
  await second.getByRole('button', { name: 'Sign out' }).click();
  await expect(second).toHaveURL('/admin/login');
  expect(await other.cookies()).toHaveLength(0);
  await other.addCookies(active);
  await second.goto('/admin');
  await expect(second).toHaveURL(/\/admin\/login/);
  await second.goBack();
  await expect(second.locator('.admin-stats')).toHaveCount(0);
  await other.close();
});
