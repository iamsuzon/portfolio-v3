// Only the previously enrolled Supabase administrator can sign in.
// Only the short-lived access token is kept in an HttpOnly cookie.
import 'server-only';
import { isWorkPath, type WorkPath } from '@/data/work-management';
import { database } from './database';
import type { AppEnv } from './env';
import { failed, succeeded } from './http';

export type AdminPath = WorkPath | '/admin' | '/admin/about' | '/admin/experience' | '/admin/form' | '/admin/google';
export const sessionName = '__Host-devsuzon';
const authPath = '/admin/login';

interface AdminState { id?: string; session?: string; until?: number }
interface AuthUser {
  id?: string; email?: string; email_confirmed_at?: string | null; is_anonymous?: boolean;
  app_metadata?: { devsuzon_admin?: boolean };
}

export function safeSection(value: unknown): AdminPath {
  return isWorkPath(value) || value === '/admin/about' || value === '/admin/experience' || value === '/admin/form' || value === '/admin/google' ? value : '/admin';
}

const sessionToken = (request: Request) => request.headers.get('cookie')?.split(';').map(part => part.trim())
  .find(part => part.startsWith(sessionName + '='))?.slice(sessionName.length + 1);

export const requestSession = (request: Request, env: AppEnv) => verifySession(env, sessionToken(request));

function authFetch(env: AppEnv, path: string, { token, body }: { token?: string; body?: object } = {}) {
  const headers: Record<string, string> = { apikey: env.SUPABASE_PUBLISHABLE_KEY };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body) headers['Content-Type'] = 'application/json';
  return fetch(env.SUPABASE_URL + path, {
    method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(6500), redirect: 'error', cache: 'no-store',
  });
}

async function adminState(env: AppEnv) {
  const { value } = await database<{ value?: AdminState | null }>(env, 'read', { key: 'admin' });
  if (!value?.id) throw new Error('Admin unavailable');
  return value;
}

const verifiedOwner = (user: AuthUser | undefined, env: AppEnv, state: AdminState) =>
  !!user?.id && state.id === user.id && !!user.email_confirmed_at &&
  !user.is_anonymous && user.email?.toLowerCase() === env.INBOX_OWNER_EMAIL.toLowerCase() &&
  user.app_metadata?.devsuzon_admin === true;

async function sessionFingerprint(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

/** Throws when the database or Supabase Auth cannot answer. */
export async function verifySession(env: AppEnv, token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const state = await adminState(env);
  if (!state.session || state.session !== await sessionFingerprint(token) || !(state.until! > Date.now())) return false;
  const response = await authFetch(env, '/auth/v1/user', { token });
  if (response.status >= 500) throw new Error('Authentication unavailable');
  return response.ok && verifiedOwner(await response.json() as AuthUser, env, state);
}

const sessionCookie = (token = '', seconds = 0) =>
  `${sessionName}=${token}; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=${seconds}`;

export async function handleLogin(request: Request, env: AppEnv): Promise<Response> {
  const state = await adminState(env);
  const form = new URLSearchParams(await request.text());
  const next = safeSection(form.get('next'));
  const fail = (message: string, status: number) => failed(request, 'Admin sign in', message, status,
    { href: authPath + '?next=' + encodeURIComponent(next), label: 'Try again' });
  const denied = () => fail('Check your email address and password and try again.', 401);
  const email = form.get('email')?.trim().toLowerCase();
  const password = form.get('password');
  if (email !== env.INBOX_OWNER_EMAIL.toLowerCase() || !password ||
      new TextEncoder().encode(password).length > 72 || form.get('mode') === 'setup') return denied();
  const response = await authFetch(env, '/auth/v1/token?grant_type=password', { body: { email, password } });
  if (response.status === 429) return fail('Too many attempts. Please wait a few minutes and try again.', 429);
  if (response.status >= 500) throw new Error('Authentication unavailable');
  if (!response.ok) return denied();
  const { user, access_token: token, expires_in: expires } =
    await response.json() as { user?: AuthUser; access_token?: string; expires_in?: number };
  if (!verifiedOwner(user, env, state) || !token || !Number.isInteger(expires) || expires! <= 0) return denied();
  const seconds = Math.min(3600, expires!);
  // Keep a single active session. A new login invalidates the previous cookie.
  await database(env, 'save', { key: 'admin', value: {
    id: user!.id, session: await sessionFingerprint(token), until: Date.now() + seconds * 1000,
  } });
  return succeeded(request, next, sessionCookie(token, seconds));
}

export async function handleLogout(request: Request, env: AppEnv): Promise<Response> {
  const token = sessionToken(request);
  if (token) {
    const state = await adminState(env);
    if (state.session && state.session === await sessionFingerprint(token)) {
      await database(env, 'save', { key: 'admin', value: { id: state.id } });
      // Invalidate locally first, even if the remote session has already expired.
      await authFetch(env, '/auth/v1/logout?scope=local', { token, body: {} }).catch(() => {});
    }
  }
  return succeeded(request, authPath, sessionCookie());
}
