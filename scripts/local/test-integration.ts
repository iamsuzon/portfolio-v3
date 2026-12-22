import { bin, guard, main, start } from './lifecycle.ts';

await main(async () => {
  guard();
  return start([bin.vitest, 'run', '--project', 'integration', ...process.argv.slice(2)], process.env).done;
});
