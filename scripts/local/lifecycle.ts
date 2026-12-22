// Shared by the developer commands: paths, the guard, the background backend and child processes.
import { spawn } from 'node:child_process';
import { closeSync, openSync, readFileSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { constants } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { assertLocalEnv, assertLoopback, mergedEnv } from './config.ts';

export const root = fileURLToPath(new URL('../..', import.meta.url));
export const backendPort = 54390;
export const backendUrl = `http://127.0.0.1:${backendPort}`;
export const paths = {
  env: join(root, '.env.local'),
  local: join(root, '.local'),
  data: join(root, '.local/data'),
  secrets: join(root, '.local/secrets.json'),
  pid: join(root, '.local/backend.pid'),
  log: join(root, '.local/backend.log'),
  login: join(root, '.local/admin-login.txt'),
};
export const envMarker = '# Written by `npm run setup:local` (devsuzon-local). Local values only.';
export const bin = {
  next: join(root, 'node_modules/next/dist/bin/next'),
  vitest: join(root, 'node_modules/vitest/vitest.mjs'),
  playwright: join(root, 'node_modules/@playwright/test/cli.js'),
};

export interface Secrets {
  publishableKey: string; workerKey: string; gmailSigningSecret: string; ownerEmail: string; ownerPassword: string;
}

/** Every command starts here, before any request. Without a configured URL the local default is assumed. */
export function guard(): Record<string, string> {
  const env = { SUPABASE_URL: backendUrl, ...mergedEnv(root) };
  assertLocalEnv(env);
  return env;
}

export function readText(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export function readSecrets(): Secrets | null {
  const text = readText(paths.secrets);
  return text === null ? null : JSON.parse(text) as Secrets;
}

export const recordedPid = () => Number(readText(paths.pid)) || null;

export function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** The process id of a healthy local backend, or null. */
export async function health(): Promise<{ pid: number } | null> {
  try {
    const response = await fetch(assertLoopback(backendUrl + '/health', backendPort), { redirect: 'error', signal: AbortSignal.timeout(2000) });
    const body = await response.json() as { ok?: boolean; service?: string };
    if (!response.ok || !body.ok || body.service !== 'devsuzon-local') return null;
    return { pid: Number(response.headers.get('x-devsuzon-pid')) };
  } catch {
    return null;
  }
}

export async function portBusy(port: number): Promise<boolean> {
  const probe = (host: string) => new Promise<boolean>(resolve => {
    const socket = connect({ port, host });
    const done = (busy: boolean) => { socket.destroy(); resolve(busy); };
    socket.setTimeout(1000, () => done(true));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
  return (await Promise.all([probe('127.0.0.1'), probe('::1')])).some(Boolean);
}

/** True when the backend on the port belongs to this checkout's secrets. */
async function acceptsKeys(secrets: Secrets): Promise<boolean> {
  const response = await fetch(assertLoopback(backendUrl + '/rest/v1/rpc/devsuzon_api', backendPort), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { apikey: secrets.publishableKey, 'x-portfolio-key': secrets.workerKey, 'content-type': 'application/json' },
    body: JSON.stringify({ operation: 'read', args: { key: 'form' } }),
  });
  await response.arrayBuffer();
  return response.ok;
}

async function reuse(secrets: Secrets): Promise<void> {
  if (!await acceptsKeys(secrets)) {
    throw new Error(`The backend on port ${backendPort} does not accept this project's keys. It may belong to another checkout; stop it there first.`);
  }
}

/** Reuses a healthy backend, otherwise starts one that keeps running after this command exits. */
export async function ensureBackend(secrets: Secrets): Promise<'started' | 'reused'> {
  if (await health()) {
    await reuse(secrets);
    return 'reused';
  }
  if (await portBusy(backendPort)) {
    // Another command may have started a backend that is still opening its database.
    for (let tries = 0; tries < 5; tries++) {
      await sleep(1000);
      if (await health()) {
        await reuse(secrets);
        return 'reused';
      }
    }
    throw new Error(`Port ${backendPort} is in use by another program. Free it and try again; nothing was stopped.`);
  }
  const log = openSync(paths.log, 'w', 0o600);
  const child = spawn(process.execPath, [join(root, 'scripts/local/server.ts')], { cwd: root, detached: true, stdio: ['ignore', log, log] });
  closeSync(log);
  child.unref();
  let exited = false;
  child.once('exit', () => { exited = true; });
  for (const deadline = Date.now() + 60000; Date.now() < deadline && !exited;) {
    const found = await health();
    if (found?.pid === child.pid && recordedPid() === child.pid) return 'started';
    await sleep(200);
  }
  if (await health()) {
    await reuse(secrets);
    return 'reused';
  }
  if (!exited) child.kill('SIGTERM');
  throw new Error(`The local backend did not start.\n${(readText(paths.log) ?? '').trim()}\nLog: ${paths.log}`);
}

export function removePid(pid: number): void {
  if (recordedPid() === pid) rmSync(paths.pid, { force: true });
}

/** Settings handed to Next.js through the process environment, which wins over every env file. */
export function appEnv(values: Record<string, string>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_WORKER_KEY', 'INBOX_OWNER_EMAIL', 'GMAIL_SIGNING_SECRET', 'GOOGLE_DELIVERY']) {
    env[key] = values[key] ?? '';
  }
  if (values.SITE_URL) env.SITE_URL = values.SITE_URL;
  return { ...env, VERCEL: '', VERCEL_ENV: '', DEPLOYMENT_TARGET: '', NEXT_TELEMETRY_DISABLED: '1' };
}

const groups = new Set<number>();
let interrupted: NodeJS.Signals | undefined;

function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    // The group has already exited.
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    interrupted = signal;
    // With no children there is nothing to forward to, so exit as the signal asks.
    if (!groups.size) process.exit(128 + constants.signals[signal]);
    for (const pid of groups) signalGroup(pid, signal);
  });
}

/** Runs a Node program in its own process group so signals reach it, and its children, exactly once. */
export function start(args: string[], env: NodeJS.ProcessEnv): { done: Promise<number>; stop(): Promise<number> } {
  if (interrupted) {
    const code = Promise.resolve(128 + constants.signals[interrupted]);
    return { done: code, stop: () => code };
  }
  const child = spawn(process.execPath, args, { cwd: root, env, detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  const pid = child.pid!;
  groups.add(pid);
  const done = new Promise<number>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      signalGroup(pid, 'SIGTERM');
      groups.delete(pid);
      resolve(code ?? 128 + constants.signals[signal!]);
    });
  });
  return { done, stop: async () => { signalGroup(pid, 'SIGTERM'); return done; } };
}

/** Prints the message without a stack trace and sets the exit code. */
export async function main(command: () => Promise<number | void>): Promise<void> {
  try {
    process.exitCode = await command() ?? 0;
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
