import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const path = (value: string) => fileURLToPath(new URL(value, import.meta.url));
const resolve = { alias: { '@': path('./src'), 'server-only': path('./tests/support/empty.ts') } };

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: 'unit', include: ['tests/unit/**/*.test.{ts,tsx}'], setupFiles: ['tests/support/no-network.ts'], testTimeout: 20000 } },
      { resolve, test: { name: 'integration', include: ['tests/integration/**/*.test.ts'], testTimeout: 30000 } },
    ],
  },
});
