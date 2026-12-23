import { afterAll, expect, test } from 'vitest';
import { handleAdminPost } from '@/lib/server/admin-post';
import { experienceDefaults, experiencePath as path, loadExperience } from '@/lib/server/experience';
import { cookieOf, createSupabase, formPost, origin } from '../support/supabase';

const { env, db, credentials } = await createSupabase();
afterAll(() => db.close());
const cookie = cookieOf(await handleAdminPost('/admin/login', formPost('/admin/login', credentials), env));
const entry = { revision: 'initial', action: 'save', company: 'Company', position: 'Role', achievements: 'Shipped a release' };
const save = (fields: Record<string, string>) => handleAdminPost(path, formPost(path, { ...entry, ...fields }, { cookie }), env);
const upload = (field: string, file: File) => {
  const body = new FormData();
  for (const [key, value] of Object.entries(entry)) body.set(key, value);
  if (field === 'resume') {
    body.set('action', 'settings');
    body.set('heading', 'Experience');
  }
  body.set(field, file);
  return handleAdminPost(path, new Request(origin + path, { method: 'POST', body, headers: { origin, cookie } }), env);
};

test('the editor requires the owner session and rejects cross-site writes', async () => {
  expect((await handleAdminPost(path, formPost(path, entry), env)).status).toBe(401);
  expect((await handleAdminPost(path, formPost(path, entry, { cookie }, 'https://other.example'), env)).status).toBe(403);
});

test('rejects unconfirmed deletion, invalid content, unknown operations and unsafe files', async () => {
  const invalid: Record<string, string>[] = [
    { company: ' ' }, { position: 'x'.repeat(121) }, { period: 'x'.repeat(81) },
    { achievements: 'a\n'.repeat(13) }, { id: 'unknown' }, { action: 'delete', id: 'matjar' },
    { action: 'up', id: 'matjar' }, { action: 'something' }, { action: 'settings', heading: ' ' },
  ];
  for (const fields of invalid) expect((await save(fields)).status).toBe(400);
  expect((await upload('logo', new File(['<svg />'], 'bad.png', { type: 'image/png' }))).status).toBe(400);
  expect((await upload('resume', new File(['<script>'], 'fake.pdf', { type: 'application/pdf' }))).status).toBe(400);
  expect((await upload('resume', new File(['%PDF-1.7\n', new Uint8Array(3 * 1024 * 1024), '%%EOF'], 'large.pdf'))).status).toBe(400);
  expect(await loadExperience(env)).toEqual(experienceDefaults);
});

test('saves a draft with separate achievements, rejects stale edits and toggles publication', async () => {
  expect((await save({ achievements: 'A\n\nB' })).status).toBe(303);
  const { revision, entries } = await loadExperience(env);
  const draft = entries[0]!;
  expect(draft).toMatchObject({ published: false, achievements: ['A', 'B'] });
  expect((await save({ action: 'delete', id: draft.id, confirm: draft.id })).status).toBe(409);
  expect((await save({ action: 'publish', id: draft.id, revision })).status).toBe(303);
  const published = await loadExperience(env);
  expect(published.entries[0]?.published).toBe(true);
  expect((await save({ action: 'unpublish', id: draft.id, revision: published.revision })).status).toBe(303);
  expect((await loadExperience(env)).entries[0]?.published).toBe(false);
});
