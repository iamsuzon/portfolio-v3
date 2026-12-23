import type { Page } from '@playwright/test';
import { expect, test } from './support';

// Chromium drops a jump that starts in the same moment a smooth scroll is interrupted.
const still = (page: Page) => page.waitForFunction(() => new Promise<boolean>(resolve => {
  const y = scrollY;
  setTimeout(() => resolve(scrollY === y), 120);
}));

test('wheel input eases to the requested distance and yields to native controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.impact dd').first()).toHaveAttribute('aria-label', '128+');
  const nativeWheel = (selector: string, options: Pick<WheelEventInit, 'deltaX' | 'ctrlKey'> = {}) => page.locator(selector).evaluate(
    (element, init) => element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120, ...init })),
    options,
  );
  await expect.poll(() => nativeWheel('body')).toBe(false);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(120);
  const positions = await page.evaluate(async () => {
    const tick = () => document.body.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 150 }));
    tick();
    tick();
    const samples = [scrollY];
    for (let i = 0; i < 100 && scrollY < 420; i++) {
      await new Promise(requestAnimationFrame);
      samples.push(scrollY);
    }
    return samples;
  });
  expect(positions[0]).toBe(120);
  expect(positions.some(y => y > 120 && y < 420)).toBe(true);
  expect(positions.at(-1)).toBe(420);
  expect(await nativeWheel('#message')).toBe(true);
  expect(await nativeWheel('body', { ctrlKey: true })).toBe(true);
  expect(await nativeWheel('body', { deltaX: 180 })).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => nativeWheel('body')).toBe(true);
});

for (const api of ['with', 'without'] as const) {
  test(`section links and Back work ${api} the Navigation API`, async ({ page }) => {
    if (api === 'without') await page.addInitScript(() => { Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }); });
    await page.goto('/');
    await page.evaluate(() => document.querySelector('#gallery')!.scrollIntoView({ behavior: 'instant' }));
    const start = await page.evaluate(() => scrollY);
    const contact = page.locator('header .primary');
    await contact.evaluate((link: HTMLAnchorElement) => link.click());
    await expect(page).toHaveURL('/#contact');
    await expect(page.locator('#brief')).toBeInViewport();
    await still(page);
    // The same link works again after scrolling away.
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await still(page);
    await contact.evaluate((link: HTMLAnchorElement) => link.click());
    await expect(page.locator('#brief')).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL('/');
    await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(start + 5);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(start - 5);
    // Scroll also returns after visiting another page.
    await page.getByRole('link', { name: 'View All' }).click();
    await expect(page.locator('h1')).toHaveText('All work.');
    await page.goBack();
    await expect(page.locator('#intro')).toBeAttached();
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(500);
  });
}

test('keyboard focus starts at the top of a new page, or at the linked section', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not tab to links by default.');
  await page.goto('/work/forma');
  await page.locator('.more-work [rel=next]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('h1')).toHaveText('Ledger.');
  await page.waitForFunction(() => !document.documentElement.dataset.pageTransition);
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.locator('.more-work .primary').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#brief')).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'misujon01@gmail.com' })).toBeFocused();
});

test('a slow homepage never blocks the page being left', async ({ page }) => {
  await page.goto('/work');
  await page.route(url => url.pathname === '/' && url.search.includes('_rsc'), async route => {
    await new Promise(resolve => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.evaluate(() => scrollTo({ top: 400, behavior: 'instant' }));
  await page.locator('nav').getByRole('link', { name: 'Home' }).click();
  await page.waitForTimeout(1300);
  await page.click('[data-slug=petal]', { timeout: 1000 });
  await expect(page.locator('#viewer')).toBeVisible({ timeout: 800 });
  await expect(page.locator('#intro')).toBeVisible({ timeout: 6000 });
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
