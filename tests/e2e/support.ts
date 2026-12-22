import { test as base, expect } from '@playwright/test';

export const slugs = ['matjar-online', 'synctoday', 'matjar-pos', 'nazmart', 'forma', 'ledger', 'roam', 'tempo', 'morrow', 'orbit', 'still-studio', 'petal', 'stride'];

// Every test fails on console errors, hydration warnings, page errors, failed assets and external requests.
export const test = base.extend<{ watch: { allow: RegExp[] } }>({
  watch: [async ({ page }, use) => {
    const problems: string[] = [], watch = { allow: [] as RegExp[] };
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) problems.push('console: ' + message.text()); });
    page.on('pageerror', error => problems.push('error: ' + error.message));
    page.on('response', response => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`); });
    page.on('request', request => {
      const { protocol, hostname } = new URL(request.url());
      if (protocol.startsWith('http') && hostname !== 'localhost') problems.push('external: ' + request.url());
    });
    await use(watch);
    expect(problems.filter(problem => !watch.allow.some(pattern => pattern.test(problem)))).toEqual([]);
  }, { auto: true }],
});
export { expect };
