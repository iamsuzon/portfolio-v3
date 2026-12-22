// Stops the backend this checkout started, and nothing else. Data is kept.
import { setTimeout as sleep } from 'node:timers/promises';
import { alive, guard, health, main, recordedPid, removePid } from './lifecycle.ts';

await main(async () => {
  guard();
  const pid = recordedPid();
  const found = await health();
  if (pid && found?.pid === pid) {
    process.kill(pid, 'SIGTERM');
    for (let tries = 0; alive(pid); tries++) {
      if (tries === 100) throw new Error(`The backend (pid ${pid}) did not stop within 10 seconds.`);
      await sleep(100);
    }
    removePid(pid);
    console.log('Local backend stopped. Data is kept in .local/data.');
    return;
  }
  if (pid && !alive(pid)) removePid(pid);
  else if (pid) throw new Error(`Process ${pid} is recorded but /health does not confirm it, so it was left running.`);
  if (found) throw new Error('A backend is running that this checkout did not record, so it was left running.');
  console.log('Local backend is not running.');
});
