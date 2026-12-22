import type { Page } from '@playwright/test';
import { expect, test } from './support';

const viewer = (page: Page) => page.locator('#viewer');
const title = (page: Page) => page.locator('#viewer-title');
const settled = (page: Page) => page.waitForFunction(() => {
  const root = document.documentElement;
  return !root.dataset.previewTransition && !root.dataset.pageTransition && !document.querySelector('.filtering, .preview-source');
});
async function openConcept(page: Page, slug: string) {
  await page.locator(`.piece[data-slug="${slug}"]`).click();
  await expect(viewer(page)).toBeVisible();
  await settled(page);
}

test('filters show the right items and drive the preview order', async ({ page }) => {
  await page.goto('/work');
  await page.selectOption('#gallery-filter', 'mobile');
  await expect(page.locator('.piece:not(.leaving-card):visible')).toHaveCount(2);
  // The archive's second grid moves while the first one resizes.
  await settled(page);
  await page.click('[data-filter=mobile]');
  await expect(page.locator('.projects > article:not(.leaving-card):visible')).toHaveCount(1);
  await settled(page);
  await expect(page.locator('.leaving-card')).toHaveCount(0);
  await openConcept(page, 'tempo');
  await expect(page.locator('#viewer-count')).toHaveText('1 / 2');
  await page.keyboard.press('ArrowRight');
  await expect(title(page)).toHaveText('Stride');
  await settled(page);
  await page.keyboard.press('ArrowRight');
  await expect(title(page)).toHaveText('Tempo');
  await settled(page);
  await page.keyboard.press('Escape');
  await expect(viewer(page)).toBeHidden();
});

test('closing returns focus and adds no history', async ({ page }) => {
  await page.goto('/');
  const length = await page.evaluate(() => history.length);
  const trigger = page.getByRole('button', { name: 'View SyncToday case study' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('SyncToday');
  await expect(page.locator('#visit')).toHaveAttribute('href', 'https://synctoday.app/');
  await settled(page);
  await page.click('#next');
  await expect(title(page)).toHaveText('Matjar POS');
  await settled(page);
  await page.click('#viewer .close');
  await expect(viewer(page)).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => history.length)).toBe(length);
});

test('rapid input always ends in one consistent state', async ({ page }) => {
  await page.goto('/');
  await page.locator('.piece[data-slug="forma"]').click();
  await expect(viewer(page)).toBeVisible();
  await page.evaluate(() => { const next = document.querySelector<HTMLButtonElement>('#next')!; for (let i = 0; i < 4; i++) next.click(); document.querySelector<HTMLButtonElement>('#previous')!.click(); });
  await expect(title(page)).toHaveText('Tempo');
  await settled(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(viewer(page)).toBeHidden();
  await settled(page);
  await openConcept(page, 'orbit');
  await expect(title(page)).toHaveText('Orbit');
});

for (const reload of [false, true]) {
  test(`Back from details restores the preview${reload ? ' after a reload' : ''}`, async ({ page }) => {
    await page.goto('/work');
    await page.selectOption('#gallery-filter', 'website');
    await settled(page);
    await page.click('[data-filter=commerce]');
    await settled(page);
    await page.locator('.piece[data-slug="petal"]').scrollIntoViewIfNeeded();
    const scroll = await page.evaluate(() => scrollY);
    await openConcept(page, 'still-studio');
    await page.click('#next');
    await expect(title(page)).toHaveText('Petal');
    await settled(page);
    const length = await page.evaluate(() => history.length);
    await page.click('#full-details');
    await expect(page).toHaveURL('/work/petal');
    await expect(page.locator('h1')).toHaveText('Petal.');
    await settled(page);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.getByRole('link', { name: 'View designs' }).click();
    await expect(page.locator('#screens')).toBeFocused();
    if (reload) await page.reload();
    await page.getByRole('link', { name: 'Back to preview' }).click();
    await expect(page).toHaveURL('/work');
    await expect(viewer(page)).toBeVisible();
    await expect(title(page)).toHaveText('Petal');
    await expect(page.locator('#full-details')).toBeFocused();
    await expect(page.locator('#gallery-filter')).toHaveValue('website');
    await expect(page.locator('[data-filter=commerce]')).toHaveAttribute('aria-pressed', 'true');
    await settled(page);
    expect(Math.abs(await page.evaluate(() => scrollY) - scroll)).toBeLessThan(5);
    expect(await page.evaluate(() => history.length)).toBe(length + 1);
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toBeHidden();
    await page.goForward();
    await expect(page).toHaveURL('/work/petal');
    await page.goBack();
    await expect(page).toHaveURL('/work');
    await expect(viewer(page)).toBeHidden();
  });
}

test('next links stay in their collection and Back walks the same path', async ({ page }) => {
  await page.goto('/work/nazmart');
  await page.locator('.more-work [rel=next]').click();
  await expect(page).toHaveURL('/work/matjar-online');
  await expect(page.locator('h1')).toHaveText('Matjar Online.');
  await settled(page);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect(page.locator('h1')).toHaveText('Nazmart.');
  await settled(page);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200);
  await page.goto('/work/stride');
  await expect(page.getByRole('link', { name: 'Back to gallery' })).toHaveAttribute('href', '/work#gallery');
  await page.locator('.more-work [rel=next]').click();
  await expect(page).toHaveURL('/work/forma');
});

test('home, archive and back keep the gallery filter and position', async ({ page }) => {
  await page.goto('/');
  await page.selectOption('#gallery-filter', 'dashboard');
  await settled(page);
  await page.getByRole('link', { name: 'View All' }).click();
  await expect(page).toHaveURL('/work');
  await settled(page);
  const length = await page.evaluate(() => history.length);
  await page.getByRole('link', { name: 'Back to portfolio' }).click();
  await expect(page.locator('#intro')).toBeAttached();
  await expect(page.locator('#gallery-filter')).toHaveValue('dashboard');
  await expect(page.locator('#gallery')).toBeInViewport();
  expect(await page.evaluate(() => history.length)).toBe(length);
});

test('links to a section of the homepage land on it', async ({ page }) => {
  await page.goto('/work/forma');
  await page.getByRole('link', { name: 'Discuss a project' }).click();
  await expect(page).toHaveURL('/#contact');
  await expect(page.locator('#brief')).toBeInViewport();
});

test('previews work with reduced motion and without View Transitions', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(Document.prototype, 'startViewTransition', { value: undefined }); });
  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    await openConcept(page, 'roam');
    await page.click('#next');
    await expect(title(page)).toHaveText('Tempo');
    await page.click('#full-details');
    await expect(page).toHaveURL('/work/tempo');
    await page.goBack();
    await expect(title(page)).toHaveText('Tempo');
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toBeHidden();
  }
});

test('the artwork is shared between the preview and the detail page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Animation inspection relies on Chromium.');
  await page.goto('/');
  await page.evaluate(() => {
    const original = document.startViewTransition.bind(document), log: string[] = [];
    Object.assign(window, { log });
    document.startViewTransition = ((callback: never) => {
      const transition = original(callback);
      transition.ready.then(() => log.push(document.getAnimations().map(a => (a.effect as KeyframeEffect).pseudoElement).filter(Boolean).join(' ')), error => log.push('failed ' + error));
      return transition;
    }) as never;
  });
  await openConcept(page, 'forma');
  await page.click('#next');
  await settled(page);
  await page.click('#full-details');
  await expect(page).toHaveURL('/work/ledger');
  await settled(page);
  await page.goBack();
  await expect(viewer(page)).toBeVisible();
  await settled(page);
  const log = await page.evaluate(() => (window as never as { log: string[] }).log);
  expect(log).toHaveLength(4);
  for (const entry of log) expect(entry).toContain('::view-transition-group(project-art)');
});
