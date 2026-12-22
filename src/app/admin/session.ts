// Pages authorize themselves. The proxy is not the authorization layer.
import 'server-only';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { sessionName, verifySession, type AdminPath } from '@/lib/server/auth';
import { readEnv, type AppEnv } from '@/lib/server/env';

/** Null when the session cannot be checked. */
export async function ownerSession(): Promise<{ env: AppEnv; signedIn: boolean } | null> {
  const token = (await cookies()).get(sessionName)?.value;
  let env: AppEnv;
  try {
    env = readEnv();
  } catch {
    return null;
  }
  if (!env.INBOX_OWNER_EMAIL) notFound();
  try {
    return { env, signedIn: await verifySession(env, token) };
  } catch {
    return null;
  }
}

export async function requireOwner(path: AdminPath): Promise<AppEnv | null> {
  const session = await ownerSession();
  if (!session) return null;
  if (!session.signedIn) redirect('/admin/login?next=' + encodeURIComponent(path));
  return session.env;
}
