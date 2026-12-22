// Guards that keep developer commands on this machine.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const loopbackHosts = ['127.0.0.1', 'localhost', '[::1]'];

/** The message never repeats the value, which may carry a password. */
export function assertLoopback(url: string, port?: number): URL {
  const parsed = URL.canParse(url) ? new URL(url) : null;
  if (!parsed || parsed.protocol !== 'http:' || !loopbackHosts.includes(parsed.hostname) || parsed.username || parsed.password ||
      (port !== undefined && Number(parsed.port || 80) !== port)) {
    throw new Error(`Local commands only talk to a plain loopback URL${port === undefined ? '' : ` on port ${port}`}, such as http://127.0.0.1:54390. ` +
      'Check SUPABASE_URL in your shell, .env.local and .env and remove hosted values.');
  }
  return parsed;
}

/** Next.js precedence: the process environment, then .env.local, then .env. */
export function mergedEnv(root: string, env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const source of [readEnvFile(join(root, '.env')), readEnvFile(join(root, '.env.local')), env]) {
    for (const [key, value] of Object.entries(source)) if (value !== undefined) merged[key] = value;
  }
  return merged;
}

export function assertLocalEnv(env: Record<string, string | undefined>): void {
  assertLoopback(env.SUPABASE_URL ?? '');
  if (env.VERCEL === '1' || env.DEPLOYMENT_TARGET === 'hosted') {
    throw new Error('VERCEL=1 or DEPLOYMENT_TARGET=hosted is set. Local commands refuse hosted settings; unset them in your shell, .env.local and .env.');
  }
}

function readEnvFile(path: string): NodeJS.Dict<string> {
  try {
    return parseEnv(readFileSync(path, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
}
