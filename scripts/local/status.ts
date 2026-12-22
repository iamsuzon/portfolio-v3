// Prints health and ports. Never prints secrets.
import { backendPort, guard, health, main, portBusy, recordedPid } from './lifecycle.ts';

await main(async () => {
  guard();
  const found = await health();
  const backend = found ? `healthy (pid ${found.pid}${found.pid === recordedPid() ? '' : ', not recorded by this checkout'})`
    : await portBusy(backendPort) ? 'not healthy: the port is in use by something else' : 'stopped';
  console.log(`Backend  port ${backendPort}: ${backend}`);
  for (const [name, port] of [['Site    ', 3000], ['E2E site', 3310]] as const) {
    console.log(`${name} port ${port}: ${await portBusy(port) ? 'in use' : 'free'}`);
  }
});
