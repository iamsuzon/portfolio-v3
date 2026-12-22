import { defineConfig, devices } from '@playwright/test';

// scripts/local/test-e2e.ts starts the isolated backend and the optimized app first.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  retries: 0,
  timeout: 30_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:3310', trace: 'off', video: 'off', screenshot: 'off' },
  projects: [
    { name: 'desktop', testIgnore: ['touch.spec.ts', 'admin.spec.ts'], use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', testMatch: 'touch.spec.ts', use: { ...devices['Pixel 7'] } },
    // One administrator session exists at a time, so these run in order in a single worker.
    { name: 'admin', testMatch: 'admin.spec.ts', fullyParallel: false, use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', testMatch: ['gallery.spec.ts', 'navigation.spec.ts'], use: { ...devices['Desktop Safari'] } },
  ],
});
