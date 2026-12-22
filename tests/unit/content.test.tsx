// Compares the typed content with the final HTML of the original site.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { allWork, concepts, featuredConcepts, findWork, neighbors, projects } from '@/data/portfolio';
import { conceptSlugs, projectSlugs } from '@/data/slugs';

const decode = (text: string) => text.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"');
const all = (html: string, pattern: RegExp) => [...html.matchAll(pattern)].map(match => match.slice(1).map(decode));
const original = (slug: string) => readFileSync(`tests/fixtures/original/${slug}.html`, 'utf8');

test('collections keep their order and the homepage features six concepts', () => {
  expect(projects.map(item => item.slug)).toEqual([...projectSlugs]);
  expect(concepts.map(item => item.slug)).toEqual([...conceptSlugs]);
  expect(featuredConcepts.map(item => item.slug)).toEqual(['forma', 'ledger', 'roam', 'tempo', 'morrow', 'orbit']);
  expect(findWork('unknown')).toBeUndefined();
});

test.each(allWork.map(item => [item.slug, item] as const))('%s matches the original page', (slug, item) => {
  const html = original(slug);
  expect(html).toContain(`<title>${item.name} — ${item.kind.replaceAll('&', '&amp;')} — DevSuzon</title>`);
  expect(all(html, /<p class="deck">(.*?)<\/p>/g)).toEqual([[item.deck]]);
  const story = html.slice(html.indexOf('<section class="story">'), html.indexOf('<section id="screens"'));
  expect(all(story, /<h3>(.*?)<\/h3><p>(.*?)<\/p>/g)).toEqual(item.story.map(({ heading, body }) => [heading, body]));
  expect(all(html, /<img class="(?:screenshot|illustration)" src="(.*?)" alt="(.*?)"/g)).toEqual(item.screens.map(({ src, caption }) => [src.replace(/^\//, ''), caption]));
  for (const screen of item.screens) { expect(screen.width).toBeGreaterThan(0); expect(screen.height).toBeGreaterThan(0); }
  const tags = /<div class="tags">(.*?)<\/div>/.exec(html)?.[1] ?? '';
  expect(all(tags, /<span>(.*?)<\/span>/g).flat()).toEqual(item.tags);
  const visit = /<a href="([^"]+)" target="_blank" rel="noopener" class="button primary">(.*?)<\/a>/.exec(html);
  expect(item.visit).toEqual(visit ? { href: visit[1], label: visit[2] } : undefined);
  expect(html).toContain(`<link rel="prev" href="${neighbors(slug).previous.slug}.html">`);
  expect(html).toContain(`<a rel="next" href="${neighbors(slug).next.slug}.html">`);
});

test('archive categories match', () => {
  const html = original('work');
  for (const item of concepts) expect(html).toContain(`data-slug="${item.slug}" data-category="${item.categories.join(' ')}"`);
  for (const item of projects) expect(html).toMatch(new RegExp(`<article data-type="${item.categories.join(' ')}" id="[a-z]+" data-slug="${item.slug}">`));
});
