import { expect, test } from './support';

test('header hides, returns and marks the current section', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('header');
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 1500);
  await expect(header).toHaveClass(/tucked/);
  await page.mouse.wheel(0, -200);
  await expect(header).not.toHaveClass(/tucked/);
  await page.locator('nav a[href="#services"]').click();
  await expect(page.locator('nav a[href="#services"]')).toHaveAttribute('aria-current', 'location');
  await expect(page).toHaveURL('/#services');
});

test('counters finish on the published figures', async ({ page }) => {
  await page.goto('/');
  await page.locator('.impact').scrollIntoViewIfNeeded();
  await expect(page.locator('.impact dd').first()).toHaveText('128+');
  await expect(page.locator('.impact dd').nth(1)).toHaveText('AED 2.4M+');
  await expect(page.locator('.impact dd').nth(2)).toHaveText('10K+');
  await expect(page.locator('.impact dd').nth(3)).toHaveText('3 to 8');
  await expect(page.locator('.impact dd').first()).toHaveAttribute('aria-label', '128+');
});

test('the computer watches the mouse and primary buttons lean towards it', async ({ page }) => {
  await page.goto('/');
  const gaze = page.locator('.gaze');
  await expect(async () => {
    await page.mouse.move(110, 300);
    await page.mouse.move(100, 300);
    await expect(page.locator('.face')).toHaveClass(/tracking/, { timeout: 200 });
  }).toPass();
  const left = await gaze.evaluate(node => (node as SVGElement).style.transform);
  await page.mouse.move(1400, 300);
  await expect.poll(() => gaze.evaluate(node => (node as SVGElement).style.transform)).not.toBe(left);
  const button = page.locator('.actions .primary'), box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width + 8, box.y + box.height / 2);
  await expect.poll(() => button.evaluate(node => node.style.translate)).toMatch(/^[1-9.]+[\d.]*px/);
  await page.mouse.move(box.x + 700, box.y + 400);
  await expect.poll(() => button.evaluate(node => node.style.translate)).toBe('');
});

test('reduced motion keeps everything visible and still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.impact dd').first()).toHaveText('128+');
  await page.mouse.move(100, 300);
  await expect(page.locator('.face')).not.toHaveClass(/tracking/);
  await page.locator('.piece[data-slug="forma"]').click();
  await expect(page.locator('#viewer')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('the Dhaka clock and FAQ work', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#localtime')).toHaveText(/^\d{1,2}:\d{2}\s[AP]M$/);
  await page.getByText('Can you work with my time zone?').click();
  await expect(page.getByText('I’m based in Dhaka (GMT+6)')).toBeVisible();
});

test('a message draft survives visiting a project and an unreachable service', async ({ page, watch }) => {
  watch.allow.push(/503|Failed to load resource|ERR_FAILED/);
  await page.goto('/');
  await page.fill('#name', 'Draft visitor');
  await page.fill('#message', 'Half a thought');
  await page.locator('.piece[data-slug="forma"]').click();
  await page.click('#full-details');
  await expect(page).toHaveURL('/work/forma');
  await page.goBack();
  await expect(page.locator('#viewer')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#viewer')).toBeHidden();
  await expect(page.locator('#message')).toHaveValue('Half a thought');
  await page.fill('#reply-email', 'draft@example.com');
  const ids: string[] = [];
  await page.route('**/api/contact', route => { ids.push(route.request().postDataJSON().requestId); return route.abort(); });
  await page.click('#send-brief');
  await expect(page.locator('#form-status')).toContainText('Couldn’t confirm delivery');
  await page.click('#send-brief');
  await expect.poll(() => ids.length).toBe(2);
  expect(ids[0]).toBe(ids[1]);
  await expect(page.locator('#message')).toHaveValue('Half a thought');
  await expect(page.locator('#form-status')).toHaveClass(/error/);
  await page.fill('#message', 'A different thought');
  await page.click('#send-brief');
  await expect.poll(() => ids.length).toBe(3);
  expect(ids[2]).not.toBe(ids[0]);
});
