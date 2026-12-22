// Playwright against a production build with a throwaway in-memory backend. Development data is not touched.
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { startBackend } from './backend.ts';
import { assertLoopback } from './config.ts';
import { appEnv, bin, guard, main, portBusy, readText, root, start } from './lifecycle.ts';

const port = 3310;
const site = `http://localhost:${port}`;
const distDir = '.next-e2e';
const random = () => randomBytes(24).toString('hex');

/** `next build` adds its output folder to tsconfig.json; put the file back. */
async function build(env: NodeJS.ProcessEnv): Promise<number> {
  const path = join(root, 'tsconfig.json');
  const before = readText(path);
  try {
    return await start([bin.next, 'build'], env).done;
  } finally {
    if (before !== null && readText(path) !== before && readText(path)?.includes(distDir)) writeFileSync(path, before);
  }
}

async function waitFor(server: { done: Promise<number> }): Promise<void> {
  let exited = false;
  void server.done.then(() => { exited = true; });
  for (const deadline = Date.now() + 60000; Date.now() < deadline && !exited; await sleep(200)) {
    try {
      const response = await fetch(assertLoopback(site + '/robots.txt', port), { redirect: 'error', signal: AbortSignal.timeout(2000) });
      await response.arrayBuffer();
      return;
    } catch {
      // Not listening yet.
    }
  }
  throw new Error('The test server did not start.');
}

await main(async () => {
  guard();
  const args = process.argv.slice(2);
  const skipBuild = args.includes('--skip-build');
  if (skipBuild && readText(join(root, distDir, 'BUILD_ID')) === null) throw new Error('No test build found. Run without --skip-build first.');
  if (await portBusy(port)) throw new Error(`Port ${port} is in use by another program. Free it and try again; nothing was stopped.`);

  const login = { email: 'owner@example.com', password: random() };
  const publishableKey = 'sb_publishable_test_' + random();
  const workerKey = random();
  const backend = await startBackend({ port: 0, workerKey, publishableKey, ownerEmail: login.email, ownerPassword: login.password });
  const folder = mkdtempSync(join(tmpdir(), 'devsuzon-e2e-'));
  let server: ReturnType<typeof start> | undefined;
  try {
    const loginFile = join(folder, 'login.json');
    writeFileSync(loginFile, JSON.stringify({ ...login, url: backend.url, workerKey, publishableKey }), { mode: 0o600 });
    const env = { ...appEnv({ SUPABASE_URL: backend.url, SUPABASE_PUBLISHABLE_KEY: publishableKey, SUPABASE_WORKER_KEY: workerKey,
      INBOX_OWNER_EMAIL: login.email, GMAIL_SIGNING_SECRET: random(), GOOGLE_DELIVERY: 'simulated', SITE_URL: site }),
      NEXT_DIST_DIR: distDir, E2E_LOGIN_FILE: loginFile };
    if (!skipBuild) {
      const code = await build(env);
      if (code) return code;
    }
    server = start([bin.next, 'start', '-H', 'localhost', '-p', String(port)], env);
    await waitFor(server);
    return await start([bin.playwright, 'test', ...args.filter(arg => arg !== '--skip-build')], env).done;
  } finally {
    await server?.stop();
    await backend.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
