// The only place that can reach Google. Outside a hosted production build nothing leaves this process.
import 'server-only';
import type { AppEnv } from './env';

const utf8 = new TextEncoder();

export async function signGoogle(key: string, message: string): Promise<string> {
  const secret = await crypto.subtle.importKey('raw', utf8.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = await crypto.subtle.sign('HMAC', secret, utf8.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

// The root secret stays on the server. Only the key scoped to this recipient goes into Script Properties.
export function pairingKey(env: AppEnv): Promise<string> {
  return signGoogle(env.GMAIL_SIGNING_SECRET, 'devsuzon-mail-v1:' + env.INBOX_OWNER_EMAIL.toLowerCase());
}

const interrupted = new Set<string>();

/** Behaves like Code.gs without sending mail. */
async function simulate(env: AppEnv, url: string, init: RequestInit): Promise<Response> {
  const deployment = /\/macros\/s\/([^/]+)\/exec$/.exec(url)?.[1] ?? '';
  if (deployment.includes('reject')) return new Response('', { status: 403 });
  const contents = String(init.body);
  if (contents.length > 12000) return Response.json({ ok: false });
  const { payload, signature } = JSON.parse(contents) as { payload?: unknown; signature?: unknown };
  const key = await pairingKey(env);
  if (typeof payload !== 'string' || signature !== await signGoogle(key, payload)) return Response.json({ ok: false });
  const data = JSON.parse(payload) as { time?: number; id?: string };
  if (!Number.isFinite(data.time) || Math.abs(Date.now() - data.time!) > 300000) return Response.json({ ok: false });
  if (deployment.includes('flaky') && !interrupted.has(String(data.id))) {
    interrupted.add(String(data.id));
    return new Response('', { status: 503 });
  }
  return Response.json({ ok: true, receipt: await signGoogle(key, 'accepted:' + signature) });
}

export async function googleFetch(env: AppEnv, url: string | URL, init: RequestInit): Promise<Response> {
  if (env.delivery === 'live') return fetch(url, init);
  if (env.delivery === 'simulated') return simulate(env, String(url), init);
  throw new Error('Google delivery is disabled');
}
