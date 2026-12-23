import { afterAll, expect, test } from 'vitest';
import { aboutDefaults, loadAbout } from '@/lib/server/about';
import { handleAdminPost } from '@/lib/server/admin-post';
import { loadCatalog } from '@/lib/server/work';
import { cookieOf, createSupabase, formPost, origin } from '../support/supabase';

const { env, db, credentials } = await createSupabase();
afterAll(() => db.close());
const projects = '/admin/projects';
const gallery = '/admin/gallery';
const login = '/admin/login';
const cookie = cookieOf(await handleAdminPost(login, formPost(login, credentials), env));
const post = (path: string, fields: Record<string, string>) =>
  handleAdminPost(path, formPost(path, { revision: 'initial', ...fields }, { cookie }), env);

test.each([projects, gallery, '/admin/about'])('%s enforces owner and same-origin checks', async path => {
  expect((await handleAdminPost(path, formPost(path, {}), env)).status).toBe(401);
  expect((await handleAdminPost(path, formPost(path, {}, { cookie }, 'https://other.example'), env)).status).toBe(403);
});

test('rejects invalid work, unsafe links, cross-collection changes and unconfirmed deletion', async () => {
  const valid = { original: 'forma', name: 'Forma', kind: 'Shop', deck: 'A store', category: 'website', action: 'save' };
  const changes: Record<string, string>[] = [{ category: 'commerce' }, { original: 'matjar-online' }, { href: 'javascript:alert(1)' },
    { href: 'https://owner:secret@example.com' }, { name: ' ' }, { action: 'delete' }, { action: 'unknown' }];
  for (const change of changes) {
    expect((await post(gallery, { ...valid, ...change })).status).toBe(400);
  }
  const fields = new FormData();
  for (const [key, value] of Object.entries({ ...valid, revision: 'initial' })) fields.set(key, value);
  fields.set('cover', new File(['<svg />'], 'fake.png', { type: 'image/png' }));
  const upload = new Request(origin + gallery, { method: 'POST', headers: { origin, cookie }, body: fields });
  expect((await handleAdminPost(gallery, upload, env)).status).toBe(400);
  expect((await loadCatalog(env)).revision).toBe('initial');
});

test('edits preserve the original cover and reject stale forms', async () => {
  const initial = await loadCatalog(env);
  const forma = initial.items.find(item => item.slug === 'forma')!;
  expect(initial.items).toHaveLength(13);
  const result = await post(gallery, { action: 'save', original: 'forma', name: 'Forma II', deck: 'New story',
    kind: 'Store', category: 'website', published: 'on', slug: 'changed', tags: 'Design, Shop' });
  expect(result.status).toBe(303);
  expect((await post(projects, { action: 'delete', original: 'nazmart', confirm: 'nazmart' })).status).toBe(409);
  const updated = await loadCatalog(env);
  expect(updated.items).toHaveLength(13);
  expect(updated.items.find(item => item.slug === 'forma')).toMatchObject({
    name: 'Forma II', cover: forma.cover, published: true, featured: false, tags: ['Design', 'Shop'],
  });
});

test('profile settings validate before saving and protect newer edits', async () => {
  const path = '/admin/about';
  expect(await loadAbout(env)).toEqual(aboutDefaults);
  const fields = { heading: 'My profile', bio: 'One\r\n\r\nTwo', alt: 'Profile picture', location: 'Lisbon',
    tools: 'PostgreSQL, React, React', timeZone: 'Europe/Lisbon', visible: 'on' };
  for (const invalid of [{ timeZone: 'Unknown/City' }, { heading: ' ' }, { tools: 'X'.repeat(41) },
    { linkedinUrl: 'https://linkedin.com.invalid/' }, { linkedinUrl: 'javascript:alert(1)' }]) {
    const response = await post(path, Object.assign({}, fields, invalid));
    expect(response.status).toBe(400);
  }
  expect((await post(path, fields)).status).toBe(303);
  expect((await post(path, { ...fields, heading: 'Stale form' })).status).toBe(409);
  expect(await loadAbout(env)).toMatchObject({
    heading: 'My profile', bio: ['One', 'Two'], tools: ['PostgreSQL', 'React'], portrait: aboutDefaults.portrait,
    location: 'Lisbon', timeZone: 'Europe/Lisbon', visible: true, linkedinUrl: '',
  });
});
