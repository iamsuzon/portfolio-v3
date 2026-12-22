import 'server-only';
import type { AppEnv } from './env';

export async function database<T>(env: AppEnv, operation: string, args: Record<string, unknown> = {}): Promise<T> {
  const url = env.SUPABASE_URL;
  if (!url || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_WORKER_KEY) throw new Error('Missing database settings');
  const response = await fetch(url + '/rest/v1/rpc/devsuzon_api', {
    method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(6000),
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, 'x-portfolio-key': env.SUPABASE_WORKER_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ operation, args }),
  });
  if (!response.ok) throw new Error('Database unavailable');
  return response.json() as Promise<T>;
}
