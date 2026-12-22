import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { concepts } from '@/data/portfolio';
import { renderStudies } from '../../scripts/artwork/views';

test('concept studies are reproducible byte for byte', () => {
  for (const { slug } of concepts) renderStudies(slug).forEach((svg, index) => {
    expect(svg, slug).toBe(readFileSync(`tests/fixtures/original/studies/${slug}-${index + 1}.svg`, 'utf8'));
    expect(readFileSync(`public/assets/studies/${slug}-${index + 1}.svg`, 'utf8')).toBe(svg);
  });
});
