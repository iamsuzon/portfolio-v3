// Reached only through the proxy rewrite. handleAdminPost repeats every check.
import { handleAdminPost, signInUnavailable } from '@/lib/server/admin-post';
import { readEnv, type AppEnv } from '@/lib/server/env';

export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  let env: AppEnv;
  try {
    env = readEnv();
  } catch {
    console.error('The server settings were rejected.');
    return signInUnavailable(request);
  }
  return handleAdminPost('/admin/' + action, request, env);
}
