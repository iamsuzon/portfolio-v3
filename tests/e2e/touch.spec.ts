import type { Page } from '@playwright/test';
import { expect, test } from './support';

async function swipe(page: Page, selector: string, dx: number, dy = 0) {
  const session = await page.context().newCDPSession(page), box = (await page.locator(selector).boundingBox())!;
  const x = box.x + box.width / 2, y = Math.min(box.y + box.height / 2, 500);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - dx / 2, y }] });
  for (let i = 1; i <= 5; i++) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - dx / 2 + dx * i / 5, y: y + dy * i / 5 }] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('mobile menu opens, closes and navigates', async ({ page }) => {
  await page.goto('/');
  const menu = page.locator('#menu'), nav = page.locator('#navigation');
  await expect(nav).toBeHidden();
  await menu.tap();
  await expect(nav).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.tap();
  await nav.getByRole('link', { name: 'FAQ' }).tap();
  await expect(nav).toBeHidden();
  await expect(page.locator('#faq')).toBeInViewport();
});

test('swiping changes the preview and ignores vertical movement', async ({ page }) => {
  await page.goto('/');
  await page.locator('.piece[data-slug="ledger"]').tap();
  const title = page.locator('#viewer-title');
  await expect(title).toHaveText('Ledger');
  await page.waitForFunction(() => !document.documentElement.dataset.previewTransition);
  await swipe(page, '#viewer-image', -140);
  await expect(title).toHaveText('Roam');
  await page.waitForFunction(() => !document.documentElement.dataset.previewTransition);
  await swipe(page, '#viewer-image', 140);
  await expect(title).toHaveText('Ledger');
  await page.waitForFunction(() => !document.documentElement.dataset.previewTransition);
  await swipe(page, '#viewer-image', 30, 10);
  await page.waitForTimeout(200);
  await expect(title).toHaveText('Ledger');
});

test('pinch, tap and swipe in the image viewer', async ({ page }) => {
  await page.goto('/work/forma');
  await page.locator('.detail-cover .enlarge').tap();
  await expect(page.locator('#lightbox')).toBeVisible();
  await page.waitForFunction(() => !document.documentElement.dataset.lightbox);
  await swipe(page, '.light-stage', -160);
  await expect(page.locator('#light-count')).toHaveText('2 / 3');
  await page.waitForFunction(() => !document.documentElement.dataset.lightbox);
  const session = await page.context().newCDPSession(page), stage = (await page.locator('.light-stage').boundingBox())!;
  const x = stage.x + stage.width / 2, y = stage.y + stage.height / 2;
  const points = (gap: number) => [{ x: x - gap, y, id: 0 }, { x: x + gap, y, id: 1 }];
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(40) });
  for (const gap of [55, 70, 80]) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(gap) });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#zoom-reset')).toHaveText('200%');
  await page.locator('#zoom-reset').tap();
  await expect(page.locator('#zoom-reset')).toHaveText('100%');
});

test('experience is reachable by touch and offers a downloadable résumé', async ({ page }) => {
  await page.goto('/');
  await page.locator('#menu').tap();
  await page.getByRole('navigation', { name: 'Main' }).getByText('Experience').tap();
  const timeline = page.locator('#experience');
  await expect(timeline).toBeInViewport();
  await expect(timeline.locator('ol > li')).toHaveCount(3);
  await expect(timeline.getByRole('link', { name: 'Download résumé' })).toHaveAttribute('href', '/api/resume');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test('tapping the LED in the scaled monitor artwork toggles retro mode', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const light = page.getByRole('button', { name: '64-bit mode' });
  for (const enabled of [true, false]) {
    await light.scrollIntoViewIfNeeded();
    const box = (await page.locator('.computer').boundingBox())!;
    await page.touchscreen.tap(box.x + box.width * 266 / 1254, box.y + box.height * 740 / 1254);
    await expect(light).toHaveAttribute('aria-pressed', String(enabled));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
  }
});
