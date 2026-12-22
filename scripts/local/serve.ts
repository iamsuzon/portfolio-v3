// `dev` and `start`: prepare the local backend, then run Next.js on loopback port 3000.
import { join } from 'node:path';
import { assertLoopback } from './config.ts';
import { appEnv, backendPort, bin, ensureBackend, envMarker, guard, paths, portBusy, readSecrets, readText, root, start } from './lifecycle.ts';

export async function serve(command: 'dev' | 'start'): Promise<number> {
  assertLoopback(guard().SUPABASE_URL!, backendPort);
  if (command === 'start' && readText(join(root, '.next/BUILD_ID')) === null) throw new Error('No build found. Run `npm run build` first.');
  if (await portBusy(3000)) throw new Error('Port 3000 is in use by another program. Free it and try again; nothing was stopped.');
  if (!readSecrets() || readText(paths.env)?.split(/\r?\n/)[0] !== envMarker) {
    const code = await start([join(root, 'scripts/local/setup.ts')], process.env).done;
    if (code) return code;
  }
  await ensureBackend(readSecrets()!);
  console.log('Site:  http://localhost:3000\nAdmin: http://localhost:3000/admin\nLogin: ' + paths.login +
    '\nThe database keeps running after this command; `npm run db:stop` stops it.');
  return start([bin.next, command, '-H', 'localhost', '-p', '3000'], appEnv(guard())).done;
}
