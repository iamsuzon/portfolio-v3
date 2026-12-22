// Run `npm run artwork` after changing a concept's name or drawing.
import { mkdirSync, writeFileSync } from 'node:fs';
import { concepts } from '../../src/data/portfolio.ts';
import { renderStudies } from './views.ts';

const directory = new URL('../../public/assets/studies/', import.meta.url);
mkdirSync(directory, { recursive: true });
for (const { slug } of concepts) {
  renderStudies(slug).forEach((svg, index) => writeFileSync(new URL(`${slug}-${index + 1}.svg`, directory), svg));
}
console.log(`Wrote studies for ${concepts.length} concepts.`);
