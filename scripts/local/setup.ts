// Prepares local secrets, .env.local, the database and the admin login. Safe to run again.
import { randomBytes } from 'node:crypto';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { assertLoopback } from './config.ts';
import { backendPort, backendUrl, ensureBackend, envMarker, guard, main, paths, readSecrets, readText } from './lifecycle.ts';
import type { Secrets } from './lifecycle.ts';

const random = () => randomBytes(32).toString('hex');

function writePrivate(path: string, content: string): void {
  writeFileSync(path, content, { mode: 0o600 });
  chmodSync(path, 0o600);
}

await main(async () => {
  assertLoopback(guard().SUPABASE_URL!, backendPort);
  if (!process.versions.node.startsWith('24.')) throw new Error('Node 24 is required. You are running ' + process.version + '.');
  const current = readText(paths.env);
  if (current !== null && current.split(/\r?\n/)[0] !== envMarker) {
    throw new Error(`${paths.env} was not written by this tool, so it was left untouched. Move it away, then run setup again.`);
  }

  mkdirSync(paths.local, { recursive: true, mode: 0o700 });
  let secrets = readSecrets();
  if (!secrets) {
    secrets = { publishableKey: 'sb_publishable_local_' + random(), workerKey: random(), gmailSigningSecret: random(),
      ownerEmail: 'owner@example.com', ownerPassword: randomBytes(18).toString('base64url') } satisfies Secrets;
    writePrivate(paths.secrets, JSON.stringify(secrets, null, 2) + '\n');
  }
  chmodSync(paths.secrets, 0o600);

  const required = { SUPABASE_URL: backendUrl, SUPABASE_PUBLISHABLE_KEY: secrets.publishableKey, SUPABASE_WORKER_KEY: secrets.workerKey,
    INBOX_OWNER_EMAIL: secrets.ownerEmail };
  const written = parseEnv(current ?? '');
  // Keep any edits of yours unless the connection settings no longer match the database.
  if (Object.entries(required).some(([key, value]) => written[key] !== value)) {
    const values = { ...required, GMAIL_SIGNING_SECRET: secrets.gmailSigningSecret, GOOGLE_DELIVERY: 'simulated' };
    writePrivate(paths.env, [envMarker, ...Object.entries(values).map(([key, value]) => `${key}=${value}`), ''].join('\n'));
  }
  chmodSync(paths.env, 0o600);

  const state = await ensureBackend(secrets);
  writePrivate(paths.login, `Local admin sign-in (http://localhost:3000/admin/login)\nEmail: ${secrets.ownerEmail}\nPassword: ${secrets.ownerPassword}\n`);

  console.log(`Local backend ${state}: ${backendUrl}
Site:   http://localhost:3000
Admin:  http://localhost:3000/admin
Login:  ${paths.login}
Next:   npm run dev`);
});
