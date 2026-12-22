// Only this site's signed-in owner can pair a Google Apps Script deployment.
import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { database } from './database';
import type { AppEnv } from './env';
import { googleFetch, pairingKey, signGoogle } from './google-transport';
import { failed, succeeded } from './http';

export { pairingKey };

export interface GoogleConfig { owner: string; deployment: string; paused?: boolean }
export interface Inquiry { id: string; name: string; email: string; topic: string; message: string }

const deploymentPattern = /^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,200})\/exec$/;

export async function appsScript(env: AppEnv): Promise<string> {
  const source = await readFile(path.join(process.cwd(), 'google', 'Code.gs'), 'utf8');
  return source.replace('__OWNER_EMAIL__', () => JSON.stringify(env.INBOX_OWNER_EMAIL));
}

export async function googleDelivery(env: AppEnv, deployment: string, data: object): Promise<boolean> {
  if (env.delivery === 'disabled' || !/^[A-Za-z0-9_-]{20,200}$/.test(deployment)) return false;
  const key = await pairingKey(env);
  const payload = JSON.stringify({ ...data, time: Date.now() });
  const signature = await signGoogle(key, payload);
  const expected = await signGoogle(key, 'accepted:' + signature);
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 11000);
    try {
      let response = await googleFetch(env, 'https://script.google.com/macros/s/' + deployment + '/exec', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload, signature }), redirect: 'manual', signal: controller.signal,
      });
      // Google's ContentService redirects to a single-use URL. Never replay the POST there.
      if ([302, 303].includes(response.status)) {
        const target = new URL(response.headers.get('location') ?? '');
        if (target.origin !== 'https://script.googleusercontent.com') return false;
        response = await googleFetch(env, target, { redirect: 'error', signal: controller.signal });
      }
      if (response.ok) {
        const result = await response.json() as { ok?: boolean; receipt?: string };
        return result.ok === true && result.receipt === expected;
      }
      if (response.status !== 429 && response.status < 500) return false;
    } catch {
      // Retry a transient failure with the same message ID. Apps Script deduplicates it.
    } finally {
      clearTimeout(timer);
    }
    if (!attempt) await new Promise(resolve => setTimeout(resolve, 600));
  }
  return false;
}

export async function googleConfig(env: AppEnv): Promise<GoogleConfig | null> {
  if (!env.GMAIL_SIGNING_SECRET || !env.INBOX_OWNER_EMAIL) return null;
  const { value } = await database<{ value?: GoogleConfig | null }>(env, 'read', { key: 'google' });
  return value?.owner === env.INBOX_OWNER_EMAIL ? value : null;
}

export async function notifyOwner(env: AppEnv, inquiry: Inquiry): Promise<void> {
  const config = await googleConfig(env);
  if (!config?.deployment || config.paused) return;
  const accepted = await googleDelivery(env, config.deployment, inquiry);
  await database(env, 'notification', { id: inquiry.id, status: accepted ? 'accepted' : 'unconfirmed' });
}

/** The caller has already checked the origin, size and owner session. */
export async function handleGooglePost(request: Request, env: AppEnv): Promise<Response> {
  const page = '/admin/google';
  const review = { href: page, label: 'Review setup' };
  if (!env.GMAIL_SIGNING_SECRET) return failed(request, 'Google notifications', 'The signing secret is missing.', 503, review);
  const config = await googleConfig(env);
  const connected = !!config?.deployment;
  const form = new URLSearchParams(await request.text());
  const action = form.get('action') ?? '';
  if (connected && ['disconnect', 'pause', 'resume'].includes(action)) {
    const value = action === 'disconnect' ? null : { ...config, paused: action === 'pause' };
    await database(env, 'save', { key: 'google', value });
    return succeeded(request, page);
  }
  const deployment = action === 'test' ? config?.deployment : deploymentPattern.exec(form.get('deployment')?.trim() || '')?.[1];
  if (!deployment || !await googleDelivery(env, deployment, { test: true, id: crypto.randomUUID() })) {
    return failed(request, 'Google notifications',
      'Connection unconfirmed. Check your web app URL, PORTFOLIO_KEY and Google authorization. Your current settings haven’t changed.', 422, review);
  }
  if (action !== 'test') await database(env, 'save', { key: 'google', value: { owner: env.INBOX_OWNER_EMAIL, deployment } });
  return succeeded(request, page + '?tested=1');
}
