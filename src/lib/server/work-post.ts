import 'server-only';
import type { WorkItem } from '@/data/portfolio';
import { collections, type Catalog, type ManagedItem, type WorkPath } from '@/data/work-management';
import { database } from './database';
import type { AppEnv } from './env';
import { failed, readEditorForm, succeeded } from './http';
import { loadCatalog } from './work';
import { imageSources, InvalidWork, prepareImage } from './work-images';

function text(value: FormDataEntryValue | null, label: string, limit: number, required = true) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (required && !clean) throw new InvalidWork('Enter ' + label + '.');
  if (clean.includes('\0') || clean.length > limit) throw new InvalidWork('Check ' + label + ' (maximum ' + limit + ' characters).');
  return clean;
}

function link(form: FormData) {
  const href = text(form.get('href'), 'the website URL', 1000, false);
  const label = text(form.get('label'), 'the link label', 50, false);
  if (!href && !label) return;
  const url = URL.parse(href);
  if (!url || url.protocol !== 'https:' || url.username || url.password)
    throw new InvalidWork('Use a valid HTTPS website address without credentials.');
  return { href: url.href, label: label || 'Visit website' };
}

async function edit(path: WorkPath, form: FormData, current: ManagedItem | undefined, uploads: Map<string, string>) {
  const { collection, categories: choices } = collections[path];
  const name = text(form.get('name'), 'a name', 80);
  const slug = current?.slug ?? (text(form.get('slug'), 'a slug', 80, false) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new InvalidWork('Enter a URL slug using lowercase letters, numbers and single hyphens.');
  const categories = Array.from(new Set(form.getAll('category').map(String)));
  if (!categories.length || categories.some(key => !Object.hasOwn(choices, key)) || (collection === 'concept' && categories.length !== 1))
    throw new InvalidWork('Choose a category.');
  const tags = [...new Set(text(form.get('tags'), 'tags', 400, false).split(',').map(tag => tag.trim()).filter(Boolean))];
  if (tags.length > 12 || tags.some(tag => tag.length > 32)) throw new InvalidWork('Use up to 12 tags, each up to 32 characters.');
  const headings = form.getAll('heading'), bodies = form.getAll('body');
  const captions = form.getAll('caption'), files = form.getAll('screen'), prior = form.getAll('prior');
  if (headings.length !== bodies.length || headings.length > 10 || captions.length > 10 ||
      prior.length !== captions.length || files.length !== captions.length) throw new InvalidWork('Use up to 10 story sections and 10 images.');
  const story = headings.map((heading, i) => ({
    heading: text(heading, 'a section heading', 120), body: text(bodies[i]!, 'the story text', 3000),
  }));
  const kind = text(form.get('kind'), 'a subtitle', 120);
  const deck = text(form.get('deck'), 'a description', 700);
  const visit = link(form);
  const file = form.get('cover');
  const cover: WorkItem['cover'] | undefined = file instanceof File && file.size
    ? { type: 'image', image: await prepareImage(file, uploads) } : current?.cover;
  if (!cover) throw new InvalidWork('Choose a cover image.');
  const screens: WorkItem['screens'] = [];
  for (const [i, caption] of captions.entries()) {
    const upload = files[i];
    const image = upload instanceof File && upload.size
      ? await prepareImage(upload, uploads)
      : current?.screens.find(screen => screen.src === prior[i]);
    if (!image || screens.some(screen => screen.src === image.src)) throw new InvalidWork('Choose an image for each screen.');
    screens.push({ ...image, caption: text(caption, 'a caption', 300) });
  }
  return { collection, name, slug, kind, deck, visit, categories, tags, cover, story, screens,
    published: form.has('published'), featured: form.has('featured') };
}

async function change(path: WorkPath, form: FormData, catalog: Catalog, uploads: Map<string, string>) {
  const { collection } = collections[path];
  const { items } = catalog;
  const original = form.get('original');
  const index = items.findIndex(item => item.slug === original && item.collection === collection);
  const current = items[index];
  const action = form.get('action');
  if (action === 'save') {
    if (original && !current) throw new InvalidWork('This item is no longer available.');
    const item = await edit(path, form, current, uploads);
    if (!current && items.some(entry => entry.slug === item.slug)) throw new InvalidWork('That URL is already in use. Choose another slug.');
    if (current) items[index] = item;
    else items.push(item);
    return item.slug;
  }
  if (!current) throw new InvalidWork('Choose an existing item.');
  if (action === 'delete' && form.get('confirm') === current.slug) {
    items.splice(index, 1);
    return '';
  }
  if (action === 'up' || action === 'down') {
    const adjacent = action === 'up'
      ? items.findLastIndex((item, i) => i < index && item.collection === collection)
      : items.findIndex((item, i) => i > index && item.collection === collection);
    if (adjacent < 0) throw new InvalidWork('This item cannot move any further.');
    items[index] = items[adjacent]!;
    items[adjacent] = current;
  } else if (action === 'publish') current.published = true;
  else if (action === 'unpublish') current.published = false;
  else throw new InvalidWork('Choose a valid action.');
  return current.slug;
}

// The common admin handler has already verified the origin and the current owner.
export async function handleWorkPost(path: WorkPath, request: Request, env: AppEnv) {
  const error = (message: string, status = 400) => failed(request, 'Portfolio', message, status, { href: path, label: 'Back to list' });
  const form = await readEditorForm(request, error);
  if (form instanceof Response) return form;
  const stale = () => error('The portfolio changed in another tab. Reload before saving.', 409);
  try {
    const catalog = await loadCatalog(env);
    if (form.get('revision') !== catalog.revision) return stale();
    const before = catalog.items.flatMap(imageSources);
    const uploads = new Map<string, string>();
    const slug = await change(path, form, catalog, uploads);
    const next = { ...catalog, revision: crypto.randomUUID() };
    if (Buffer.byteLength(JSON.stringify(next)) > 245000) return error('The portfolio is full. Shorten some text or remove unused items.');
    if (uploads.size && (await loadCatalog(env)).revision !== catalog.revision) return stale();
    for (const [key, value] of uploads) await database(env, 'save', { key, value });
    await database(env, 'save', { key: 'portfolio', value: next });
    // Old URLs stop resolving immediately. Release replaced image data after committing the new references.
    const used = new Set(next.items.flatMap(imageSources));
    await Promise.all(before.filter(key => !used.has(key)).map(key =>
      database(env, 'save', { key, value: null }).catch(() => console.error('Unused portfolio image could not be cleared.'))));
    return succeeded(request, path + (slug ? '?saved=' + slug + '&v=' + next.revision + '#item-' + slug : '?deleted=1'));
  } catch (e) {
    if (e instanceof InvalidWork) return error(e.message);
    return error('Couldn’t save the portfolio. Please try again.', 503);
  }
}
