import 'server-only';
import { adminPaths, isWorkPath } from '@/data/work-management';
import { handleAboutPost } from './about';
import { handleLogin, handleLogout, requestSession } from './auth';
import { database } from './database';
import type { AppEnv } from './env';
import { experiencePath, handleExperiencePost } from './experience';
import { parseFormSettings } from './form-config';
import { handleGooglePost } from './google';
import { failed, noStore, readLimited, sameOrigin, succeeded } from './http';
import { handleWorkPost } from './work-post';

export function signInUnavailable(request: Request): Response {
  return failed(request, 'Sign-in unavailable', 'We couldn’t verify your session. Please try again.', 503,
    { href: '/admin/login', label: 'Try again' });
}

export async function handleAdminPost(path: string, request: Request, env: AppEnv): Promise<Response> {
  if (!adminPaths.includes(path) || !env.INBOX_OWNER_EMAIL) return new Response('Not found', { status: 404, headers: noStore });
  const forbidden = () => failed(request, 'Forbidden', 'Forbidden', 403, { href: '/admin', label: 'Back to admin' });
  if (path === '/admin' || !sameOrigin(request)) return forbidden();
  // Authenticate editors before reading any uploaded images.
  const work = isWorkPath(path);
  let body = '';
  if (!work && path !== '/admin/about' && path !== experiencePath) {
    if (!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')) return forbidden();
    const text = await readLimited(request, 24576).catch(() => null);
    if (text === null) return forbidden();
    body = text;
  }
  try {
    if (path === '/admin/login' || path === '/admin/logout') {
      const checked = new Request(request.url, { method: 'POST', headers: request.headers, body });
      return await (path === '/admin/login' ? handleLogin : handleLogout)(checked, env);
    }
    if (!await requestSession(request, env)) {
      return failed(request, 'Sign in required', 'Sign in before making changes.', 401,
        { href: '/admin/login?next=' + encodeURIComponent(path), label: 'Sign in' });
    }
  } catch {
    return signInUnavailable(request);
  }
  try {
    if (path === '/admin/about') return await handleAboutPost(request, env);
    if (path === experiencePath) return await handleExperiencePost(request, env);
    if (work) return await handleWorkPost(path, request, env);
    if (path === '/admin/google') {
      const checked = new Request(request.url, { method: 'POST', headers: request.headers, body });
      return await handleGooglePost(checked, env);
    }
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
