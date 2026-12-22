// The background database and Auth server. Started by setup, dev and start; stopped by `npm run db:stop`.
import { writeFileSync } from 'node:fs';
import { startBackend } from './backend.ts';
import { backendPort, guard, main, paths, readSecrets, removePid } from './lifecycle.ts';

await main(async () => {
  guard();
  const secrets = readSecrets();
  if (!secrets) throw new Error('Run `npm run setup:local` first.');
  const backend = await startBackend({ ...secrets, dataDir: paths.data, port: backendPort });
  writeFileSync(paths.pid, String(process.pid), { mode: 0o600 });
  console.log('Local backend listening on ' + backend.url);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    // Replace the command-line handlers, which would exit before the database is flushed.
    process.removeAllListeners(signal);
    process.once(signal, () => {
      backend.close().finally(() => {
        removePid(process.pid);
        process.exit(0);
      });
    });
  }
});
