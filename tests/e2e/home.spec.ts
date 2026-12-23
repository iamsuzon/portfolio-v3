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

test('the monitor plays the muted pitch without visible controls and pauses offscreen', async ({ page }) => {
  await page.addInitScript(() => {
    // Record even the short effects that may finish before the page load event.
    new MutationObserver(records => {
      for (const { target } of records) {
        if (!(target instanceof HTMLCanvasElement)) continue;
        const signal = target.dataset.signal;
        const video = target.parentElement?.querySelector('video');
        if (signal && video) performance.mark('monitor-' + signal, { detail: video.currentTime });
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-signal'] });
  });
  await page.goto('/');
  const video = page.locator('.computer video');
  const signalTimes = (signal: string) => page.evaluate(name =>
    performance.getEntriesByName('monitor-' + name).map(mark => (mark as PerformanceMark).detail), signal);
  await expect(video).toHaveAttribute('src', '/assets/pitch.webm');
  await expect(video).toHaveJSProperty('muted', true);
  await expect(video).toHaveJSProperty('loop', true);
  await expect(video).toHaveJSProperty('playsInline', true);
  await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
  expect(await signalTimes('startup')).toEqual([0]);
  await expect(page.locator('.monitor canvas')).toBeHidden();
  await expect(video).toHaveJSProperty('controls', false);
  await page.locator('.monitor').hover();
  await expect(page.locator('.monitor svg')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pause introduction' }).click();
  await expect(video).toHaveJSProperty('paused', true);
  const away = () => page.locator('#contact').evaluate(node => node.scrollIntoView({ behavior: 'instant' }));
  const back = () => page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await away();
  await expect(video).not.toBeInViewport();
  await back();
  await expect(video).toBeInViewport();
  await page.getByRole('button', { name: 'Play introduction' }).click();
  await expect(video).toHaveJSProperty('paused', false);
  await expect(video).toHaveJSProperty('muted', true);
  await away();
  await expect(video).toHaveJSProperty('paused', true);
  await back();
  await expect(video).toHaveJSProperty('paused', false);
  expect(await signalTimes('startup')).toHaveLength(1);
  await expect.poll(() => signalTimes('tracking'), { timeout: 21000 }).toHaveLength(1);
  await expect(page.locator('.monitor canvas')).toBeHidden();
  await expect(video).toHaveJSProperty('paused', false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(video).toHaveJSProperty('paused', true);
});

test('primary buttons lean towards the mouse', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.impact dd').first()).toHaveAttribute('aria-label', '128+');
  const button = page.locator('.actions .primary'), box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width + 8, box.y + box.height / 2);
  await expect.poll(() => button.evaluate(node => node.style.translate)).toMatch(/^[1-9.]+[\d.]*px/);
  await page.mouse.move(box.x + 700, box.y + 400);
  await expect.poll(() => button.evaluate(node => node.style.translate)).toBe('');
});

test('experience milestones animate on first entry and stay visible on return', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.impact dd').first()).toHaveAttribute('aria-label', '128+');
  const timeline = page.locator('.timeline');
  const reveal = () => timeline.evaluate(node => node.scrollIntoView({ behavior: 'instant', block: 'center' }));
  const active = () => timeline.evaluate(node => node.getAnimations({ subtree: true }).length);
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await reveal();
  await expect.poll(active).toBeGreaterThan(0);
  await expect.poll(active).toBe(0);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(timeline).not.toBeInViewport();
  await reveal();
  await expect(timeline).toBeInViewport();
  expect(await active()).toBe(0);
  await expect(timeline.locator('.timeline-details').first()).toHaveCSS('opacity', '1');
});

test('reduced motion keeps everything visible and still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.impact dd').first()).toHaveText('128+');
  await expect(page.locator('.computer video')).toHaveJSProperty('paused', true);
  await expect(page.locator('.monitor canvas')).toBeHidden();
  await expect(page.locator('.computer video')).toHaveAttribute('poster', '/assets/pitch-poster.webp');
  await expect(page.getByRole('button', { name: 'Play introduction' })).toBeVisible();
  await page.locator('#experience').scrollIntoViewIfNeeded();
  expect(await page.locator('#experience').evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(page.locator('.timeline-line').first()).toHaveCSS('transform', 'none');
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
