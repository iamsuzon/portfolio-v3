import 'server-only';
import { handleLogin, handleLogout, requestSession } from './auth';
import { database } from './database';
import type { AppEnv } from './env';
import { parseFormSettings } from './form-config';
import { handleGooglePost } from './google';
import { failed, noStore, readLimited, sameOrigin, succeeded } from './http';

const paths = ['/admin', '/admin/login', '/admin/logout', '/admin/form', '/admin/google'];

export function signInUnavailable(request: Request): Response {
  return failed(request, 'Sign-in unavailable', 'We couldn’t verify your session. Please try again.', 503,
    { href: '/admin/login', label: 'Try again' });
}

export async function handleAdminPost(path: string, request: Request, env: AppEnv): Promise<Response> {
  if (!paths.includes(path) || !env.INBOX_OWNER_EMAIL) return new Response('Not found', { status: 404, headers: noStore });
  const forbidden = () => failed(request, 'Forbidden', 'Forbidden', 403, { href: '/admin', label: 'Back to admin' });
  if (path === '/admin' || !sameOrigin(request) ||
      !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return forbidden();
  const body = await readLimited(request, 24576).catch(() => null);
  if (body === null) return forbidden();
  // The body has been consumed, so the handlers get a copy holding the size-checked text.
  const checked = new Request(request.url, { method: 'POST', headers: request.headers, body });
  try {
    if (path === '/admin/login') return await handleLogin(checked, env);
    if (path === '/admin/logout') return await handleLogout(checked, env);
    if (!await requestSession(checked, env)) {
      return failed(request, 'Sign in required', 'Sign in before making changes.', 401,
        { href: '/admin/login?next=' + encodeURIComponent(path), label: 'Sign in' });
    }
  } catch {
    return signInUnavailable(request);
  }
  try {
    if (path === '/admin/google') return await handleGooglePost(checked, env);
    const { config, valid } = parseFormSettings(new URLSearchParams(body));
    if (!valid) {
      return failed(request, 'Contact form', 'Check the text fields, topic lengths and character limit.', 400,
        { href: '/admin/form', label: 'Back to contact form' });
    }
    await database(env, 'save', { key: 'form', value: config });
    return succeeded(request, '/admin/form?saved=1');
  } catch {
    return failed(request, 'Service unavailable', 'Couldn’t reach the service. Please try again.', 503,
      { href: path, label: 'Try again' });
  }
}
