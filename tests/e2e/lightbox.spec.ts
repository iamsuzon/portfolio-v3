import { expect, test } from './support';

test('zoom, pan limits, keyboard, navigation and focus', async ({ page }) => {
  await page.goto('/work/matjar-online');
  const box = page.locator('#lightbox'), zoom = page.locator('#zoom-reset');
  const cover = page.getByRole('button', { name: 'Enlarge Matjar Online cover' });
  await cover.click();
  await expect(box).toBeVisible();
  await expect(page.locator('#light-count')).toHaveText('1 / 3');
  await expect(page.locator('#zoom-out')).toBeDisabled();
  await page.keyboard.press('+');
  await expect(zoom).toHaveText('150%');
  for (let i = 0; i < 8; i++) await page.keyboard.press('+');
  await expect(zoom).toHaveText('400%');
  await expect(page.locator('#zoom-in')).toBeDisabled();
  const stage = (await page.locator('.light-stage').boundingBox())!;
  const center = [stage.x + stage.width / 2, stage.y + stage.height / 2] as const;
  await page.mouse.move(...center);
  await page.mouse.down();
  await page.mouse.move(center[0] + 90, center[1] + 40);
  await expect.poll(() => page.locator('.light-media').evaluate(node => node.style.transform)).toMatch(/translate\(90px, 40px\)/);
  await page.mouse.up();
  await page.keyboard.press('0');
  await expect(zoom).toHaveText('100%');
  await page.mouse.wheel(0, -300);
  await expect(zoom).not.toHaveText('100%');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#light-count')).toHaveText('2 / 3');
  await expect(zoom).toHaveText('100%');
  await expect(page.locator('#light-caption')).toHaveText('Store setup brings language, visual identity and products into one view.');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#light-count')).toHaveText('3 / 3');
  for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest('#lightbox'))).toBe(true); }
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(cover).toBeFocused();
});

test('concept studies open in the viewer and links still work as links', async ({ page }) => {
  await page.goto('/work/forma');
  const link = page.locator('.screens .enlarge').nth(1);
  await expect(link).toHaveAttribute('href', '/assets/studies/forma-2.svg');
  await link.click();
  await expect(page.locator('#light-count')).toHaveText('3 / 3');
  await page.click('#light-next');
  await expect(page.locator('#light-count')).toHaveText('1 / 3');
  await page.click('#light-close');
  await expect(link).toBeFocused();
});
