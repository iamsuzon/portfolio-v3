import { main } from './lifecycle.ts';
import { serve } from './serve.ts';

await main(() => serve('start'));
