import 'server-only';
import { database } from './database';
import type { AppEnv } from './env';
import { formConfig } from './form-config';
import { notifyOwner } from './google';
import { noStore, readLimited, resultPage, sameOrigin } from './http';

export async function handleContact(request: Request, env: AppEnv, schedule: (job: () => Promise<void>) => void): Promise<Response> {
  const type = request.headers.get('content-type')?.split(';')[0]!.toLowerCase();
  const json = type === 'application/json';
  function respond(status: number, message: string) {
    const ok = status < 300;
    if (json) return Response.json({ ok, message }, { status, headers: noStore });
    return resultPage(ok ? 'Message sent' : 'Message not sent', message, status, { href: '/#contact', label: 'Back to portfolio' });
  }
  if (!json && type !== 'application/x-www-form-urlencoded') return respond(415, 'Unsupported format.');
  if ((request.headers.get('origin') && !sameOrigin(request)) || request.headers.get('sec-fetch-site') === 'cross-site')
    return respond(403, 'Please submit from the portfolio.');
  if (!request.body) return respond(400, 'Enter your contact details and message.');
  let data: Record<string, unknown> | null;
  try {
    const body = await readLimited(request, 49152);
    if (body === null) return respond(413, 'Please shorten your message.');
    data = json ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
  } catch {
    return respond(400, 'Check the form and try again.');
  }
  let config;
  try { config = await formConfig(env); }
  catch { return respond(503, 'Couldn’t load the form. Please try again.'); }
  if (!config.enabled) return respond(403, 'Inquiries are paused. Please contact me by email.');
  const field = (key: string) => {
    const value = data?.[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  const name = field('name'), email = field('email'), topic = field('topic'), message = field('message');
  const id = field('requestId') || crypto.randomUUID();
  if (!name || name.length > 80 || /[\x00-\x1f]/.test(name) ||
      email.length > 254 || !/^[^\s@<>,;\x00-\x1f]+@[^\s@<>,;\x00-\x1f]+\.[^\s@<>,;\x00-\x1f]+$/.test(email) ||
      !config.topics.includes(topic) || !message || message.length > config.limit || message.includes('\0') ||
      !/^[a-f0-9-]{36}$/i.test(id)) {
    return respond(400, 'Check your name, email and project details.');
  }
  try {
    const result = await database<{ id?: number; duplicate?: boolean; limited?: boolean }>(env, 'submit', { request_id: id, name, email, topic, message });
    if (result.limited) return respond(429, 'Please wait a few minutes before sending another message.');
    if (!result.id && !result.duplicate) throw new Error('Submission not confirmed');
    if (result.id && env.GMAIL_SIGNING_SECRET && env.INBOX_OWNER_EMAIL) {
      // Only a new, committed row triggers email. Delivery never controls the visitor response.
      const inquiry = { id: String(result.id), name, email, topic, message };
      schedule(() => notifyOwner(env, inquiry).catch(() => console.error('Unable to process the inquiry notification.')));
    }
    return respond(201, config.confirmation);
  } catch {
    return respond(503, 'I couldn’t confirm your message. Please try again.');
  }
}
