import { expect, slugs, test } from './support';

test('legacy addresses redirect and keep the query string', async ({ request }) => {
  const cases: [string, string][] = [['/index', '/'], ['/index.html', '/'], ['/work.html', '/work'], ...slugs.flatMap(slug => [[`/${slug}`, `/work/${slug}`], [`/${slug}.html`, `/work/${slug}`]] as [string, string][])];
  await Promise.all(cases.map(async ([from, to]) => {
    const response = await request.get(from + '?ref=a%20b', { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    const target = new URL(response.headers().location!, 'http://localhost:3310');
    expect(target.pathname, from).toBe(to);
    expect(target.searchParams.get('ref')).toBe('a b');
  }));
});

test('anchors survive a legacy redirect', async ({ page }) => {
  await page.goto('/index.html#faq');
  await expect(page).toHaveURL('/#faq');
  await expect(page.locator('#faq')).toBeInViewport();
});

test('unknown, retired and internal paths are 404', async ({ request }) => {
  for (const path of ['/work/unknown', '/unknown', '/unknown.html', '/inbox', '/inbox/gmail', '/admin/unknown', '/api/internal/admin/form', '/app.js', '/style.css', '/gmail-setup.js', '/server/index.js', '/drizzle/0000_inquiries.sql', '/.openai/hosting.json', '/.env.local'])
    expect((await request.get(path)).status(), path).toBe(404);
  expect((await request.post('/inbox', { data: '' })).status()).toBe(404);
  expect((await request.post('/api/internal/admin/form', { form: { title: 'x' } })).status()).toBe(404);
  expect((await request.get('/api/contact')).status()).toBe(405);
});

test('every page has its own metadata, a canonical address and valid links and images', async ({ request }) => {
  const seen = new Set<string>(), links = new Set<string>();
  for (const path of ['/', '/work', ...slugs.map(slug => '/work/' + slug)]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    const html = await response.text();
    const title = /<title>(.*?)<\/title>/.exec(html)![1]!;
    expect(seen.has(title), title).toBe(false);
    seen.add(title);
    expect(html).toContain(`<link rel="canonical" href="http://localhost:3310${path === '/' ? '' : path}`);
    for (const match of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) links.add(match[1]!);
  }
  for (const link of links) expect((await request.get(link)).status(), link).toBe(200);
  expect((await request.get('/')).headers()['cache-control']).toMatch(/no-store/);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const slug of slugs) expect(sitemap).toContain('/work/' + slug);
  expect(sitemap).not.toContain('admin');
  expect(await (await request.get('/robots.txt')).text()).toMatch(/Disallow: \/admin/);
});

for (const width of [390, 768, 1440]) {
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/work', ...slugs.map(slug => '/work/' + slug)]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
}
