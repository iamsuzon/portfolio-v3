// Run node scripts/build-details.mjs after changing the archive, stories or artwork.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {concepts} from './concepts.mjs';
import {view} from './views.mjs';

const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
const expand = icon('M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');
const dir = new URL('../public/', import.meta.url);
const archive = readFileSync(new URL('work.html',dir),'utf8');
const output = (path,data) => writeFileSync(new URL(path,dir), data);
mkdirSync(new URL('assets/studies/',dir), {recursive:true});

const captions = {
  'matjar-online': ['Store setup brings language, visual identity and products into one view.', 'An example order moves from payment through pickup to delivery in Sharjah.'],
  'synctoday': ['A salon’s opening hours and booking link appear on its own website.', 'The booking widget shows the selected service, duration and available times.'],
  'matjar-pos': ['The counter view breaks down cash, digital payments and order totals.', 'The weekly report puts daily sales side by side.'],
  nazmart: ['A perfume storefront pairs a featured bottle with the latest collection.', 'A clothing store uses the same platform for seasonal offers and product categories.']
};

const projects = [...archive.matchAll(/<article [^>]*data-slug="([^"]+)">([\s\S]*?)<\/article>/g)].map(([,slug,html])=>({
  slug,
  name: html.match(/<h3>(.*?)<\/h3>/)[1],
  kind: html.match(/<h3>.*?<\/h3><p>(.*?)<\/p>/)[1],
  deck: html.match(/class="summary">(.*?)<\/p>/)[1],
  cover: html.split('<div class="caption">')[0].trim().replaceAll(' loading="lazy"',''),
  story: [...html.matchAll(/<h4>(.*?)<\/h4><p>(.*?)<\/p>/g)].map(([,heading,body])=>[heading,body]),
  tags: html.match(/<div class="tags">.*?<\/div>/)?.[0] || '',
  visit: html.match(/<a href=.*?<\/a>/)[0],
  screens: [...html.matchAll(/<img [^>]*src="(.*?)"/g)].map(([,src],i)=>[src,captions[slug][i]])
}));

const gallery = [...archive.matchAll(/<button class="piece" data-slug="(.*?)" .*?data-description="(.*?)">\s*(.*?)<strong>(.*?)<\/strong><span>(.*?)<\/span>/g)]
.map(([,slug,deck,cover,name,kind])=>{
  const {story,captions,colors} = concepts[slug];
  const screens = captions.map((caption,i)=>{
    const src = 'assets/studies/'+slug+'-'+(i+1)+'.svg';
    output(src,view(slug,name,colors,i===1));
    return [src,caption];
  });
  return {slug,deck,cover,name,kind,story,screens};
});

if (projects.length!==4 || gallery.length!==Object.keys(concepts).length) throw Error('Check project markup in work.html');
for (const group of [projects,gallery]) {
  const concept = group===gallery;
  const section = concept?'gallery':'work';
  for (const [idx,item] of group.entries()) {
    const {slug,name,kind,cover,deck,tags,visit,story,screens} = item;
    const previous = group.at(idx-1);
    const next = group[(idx+1)%group.length];
    const images = screens.map(([src,caption])=>{
      const image = `<img class="${concept?'illustration':'screenshot'}" src="${src}" alt="${caption}" loading="lazy">`;
      return `<figure><a class="enlarge${concept?' design':''}" href="${src}" aria-label="Enlarge image. ${caption}">${image}${expand}</a><figcaption>${caption}</figcaption></figure>`;
    });
    output(slug+'.html',`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} — ${kind} — DevSuzon</title>
<meta name="description" content="${deck}">
<link rel="prev" href="${previous.slug}.html">
<link rel="icon" href="assets/mark.svg">
<link rel="preload" href="assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<script src="project-transition.js" defer blocking="render"></script>
<script src="interactions.js" defer></script>
<script src="lightbox.js" defer></script>
</head>
<body id="top">
<a class="skip" href="#main">Skip to content</a>
<header>
 <div class="wrap bar detail-header">
 <a href="index.html" class="logo"><img src="assets/mark.svg" alt="" width="30" height="37">DevSuzon</a>
 <div class="row"><a href="work.html#${section}">${concept?'Back to gallery':'Back to work'}</a><a class="button primary" href="index.html#contact">Let’s talk</a></div>
 </div>
</header>
<main id="main" class="wrap detail" data-project="${slug}">
 <section class="detail-hero">
  <div>
   <p class="kind">${concept?'Concept · ':''}${kind}</p>
   <h1>${name}<span>.</span></h1>
   <p class="deck">${deck}</p>
   ${tags?tags+'\n   ':''}<div class="row">${visit||''}<a class="button${concept?' primary':''}" href="#screens">${concept?'View designs':'View screens'}</a></div>
  </div>
  <div class="detail-cover">${cover}<button class="enlarge" aria-label="Enlarge ${name} cover" hidden>${expand}</button></div>
 </section>
 <section class="story">
  <h2>${concept?'Design story':'Project story'}<span>.</span></h2>
  <div>${story.map(([heading,text])=>`<h3>${heading}</h3><p>${text}</p>`).join('\n   ')}</div>
 </section>
 <section id="screens" class="screens">
  <h2>${concept?'Design explorations':'Product screens'}<span>.</span></h2>
  <div>${images.join('\n   ')}</div>
 </section>
 <div class="more-work">
  <a rel="next" href="${next.slug}.html"><span>Next ${concept?'concept':'project'}</span>${next.name}</a>
  <a class="button primary" href="index.html#contact">Discuss a project</a>
 </div>
</main>
<dialog id="lightbox" aria-label="${name} image gallery">
 <div class="lightbar">
  <strong>${name}</strong>
  <span id="light-count"></span>
  <div class="zoom-tools">
   <button id="zoom-out" aria-label="Zoom out">${icon('M5 12h14')}</button>
   <button id="zoom-reset" aria-label="Reset zoom" title="Reset zoom">100%</button>
   <button id="zoom-in" aria-label="Zoom in">${icon('M5 12h14M12 5v14')}</button>
  </div>
  <button id="light-close" aria-label="Close image gallery" autofocus>${icon('M6 6l12 12M18 6 6 18')}</button>
 </div>
 <div class="light-stage"><div class="light-media"></div></div>
 <div class="lightnav">
  <button id="light-prev" aria-label="Previous image">${icon('M20 12H4m7-7-7 7 7 7')}</button>
  <p id="light-caption" aria-live="polite" aria-atomic="true"></p>
  <button id="light-next" aria-label="Next image">${icon('M4 12h16m-7-7 7 7-7 7')}</button>
 </div>
</dialog>
${archive.slice(archive.indexOf('<footer'))}`);
  }
}
