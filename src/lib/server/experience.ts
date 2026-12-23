import 'server-only';
import type { CoverImage } from '@/data/portfolio';
import { database } from './database';
import { readEnv, type AppEnv } from './env';
import { failed, readEditorForm, succeeded } from './http';
import { InvalidWork, mediaPath, prepareImage } from './work-images';

export const logoPath = mediaPath + 'experience-';
export const experiencePath = '/admin/experience';
export interface Milestone {
  id: string;
  company: string;
  position: string;
  period: string;
  achievements: string[];
  logo?: CoverImage;
  published: boolean;
}

export interface Experience {
  revision: string;
  visible: boolean;
  heading: string;
  intro: string;
  entries: Milestone[];
  showResume: boolean;
  resume: { parts: string[]; name: string } | null;
}

export const experienceDefaults: Experience = {
  revision: 'initial', visible: true, heading: 'Experience',
  intro: 'I build software for merchants and service businesses. At Matjar, I lead the team and still write production code.',
  entries: [
    {
      id: 'matjar', published: true, company: 'Matjar', period: 'Present', position: 'Full-Stack Engineer & team lead',
      achievements: [
        'Grew the development team from three to eight while continuing to ship core features.',
        'Connected a Next.js storefront to Laravel and Node.js services for more than 128 stores across the UAE.',
      ],
    },
    {
      id: 'synctoday', published: true, company: 'SyncToday', period: '', position: 'Scheduling & subscriptions',
      achievements: [
        'Helped build a booking flow that lets each branch set its own hours and customers book directly on the business’s website.',
      ],
    },
    {
      id: 'nazmart', published: true, company: 'Nazmart', period: '', position: 'Full-stack development',
      achievements: [
        'Contributed to a Laravel store builder with drag-and-drop editing in Vue and inventory tracking for individual product variants.',
      ],
    },
  ],
  showResume: true, resume: null,
};

export async function loadExperience(env: AppEnv): Promise<Experience> {
  if (!env.SUPABASE_URL) return structuredClone(experienceDefaults);
  const { value } = await database<{ value: Experience | null }>(env, 'read', { key: 'experience' });
  return value ?? structuredClone(experienceDefaults);
}

export async function publicExperience() {
  try {
    const { visible, heading, intro, entries, showResume } = await loadExperience(readEnv());
    const published = entries.filter(entry => entry.published);
    return visible && (published.length || showResume) ? { heading, intro, entries: published, showResume } : null;
  } catch {
    return null;
  }
}

function text(form: FormData, key: string, limit: number, required = true) {
  const raw = form.get(key);
  const value = typeof raw === 'string' ? raw.trim() : '';
  if ((required && !value) || value.includes('\0') || value.length > limit)
    throw new InvalidWork('Check the required fields and their lengths.');
  return value;
}

// Keep each base64 record below the local backend's 256 KiB JSON limit.
async function prepareResume(file: File, uploads: Map<string, string>) {
  if (file.size > 3 * 1024 * 1024) throw new InvalidWork('The résumé must be 3 MB or smaller.');
  const data = Buffer.from(await file.arrayBuffer());
  if (!/^%PDF-\d\.\d/.test(data.subarray(0, 8).toString('latin1')) || !data.subarray(-1024).includes('%%EOF'))
    throw new InvalidWork('Choose a valid PDF résumé.');
  const parts: string[] = [];
  const id = crypto.randomUUID();
  const size = 180 * 1024;
  for (let offset = 0; offset < data.length; offset += size) {
    const key = 'resume-' + id + '-' + parts.length;
    uploads.set(key, data.subarray(offset, offset + size).toString('base64'));
    parts.push(key);
  }
  return { name: file.name.slice(-120), parts };
}

async function update(config: Experience, form: FormData, uploads: Map<string, string>) {
  const action = form.get('action');
  if (action === 'settings') {
    config.heading = text(form, 'heading', 80);
    config.intro = text(form, 'intro', 400, false);
    config.visible = form.has('visible');
    config.showResume = form.has('showResume');
    const file = form.get('resume');
    if (file instanceof File && file.size) {
      if (form.has('restore')) throw new InvalidWork('Choose either a replacement PDF or the original résumé.');
      config.resume = await prepareResume(file, uploads);
    } else if (form.has('restore')) config.resume = null;
    return;
  }
  const id = form.get('id');
  const { entries } = config;
  const index = entries.findIndex(entry => entry.id === id);
  const current = entries[index];
  if (action === 'save') {
    if (id && !current) throw new InvalidWork('This entry no longer exists.');
    const achievements = text(form, 'achievements', 2500).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (achievements.length > 12) throw new InvalidWork('Enter up to 12 achievements per entry.');
    const item: Milestone = {
      id: current?.id ?? crypto.randomUUID(), published: form.has('published'),
      company: text(form, 'company', 100), position: text(form, 'position', 120),
      period: text(form, 'period', 80, false), achievements,
    };
    const file = form.get('logo');
    if (file instanceof File && file.size) {
      if (form.has('removeLogo')) throw new InvalidWork('Choose either a new logo or the initials.');
      item.logo = await prepareImage(file, uploads, logoPath);
    } else if (current?.logo && !form.has('removeLogo')) item.logo = current.logo;
    if (current) entries[index] = item;
    else entries.unshift(item);
    return;
  }
  if (!current) throw new InvalidWork('Choose an existing timeline entry.');
  if (action === 'delete' && form.get('confirm') === current.id) entries.splice(index, 1);
  else if (action === 'publish' || action === 'unpublish') current.published = action === 'publish';
  else if (action === 'up' || action === 'down') {
    const other = index + (action === 'up' ? -1 : 1);
    if (!entries[other]) throw new InvalidWork('This entry cannot move any further.');
    entries[index] = entries[other];
    entries[other] = current;
  } else throw new InvalidWork('Choose a valid action.');
}

function assets(config: Experience) {
  return new Set([...(config.resume?.parts ?? []), ...config.entries.flatMap(item => item.logo ? [item.logo.src] : [])]);
}

export async function handleExperiencePost(request: Request, env: AppEnv) {
  const error = (message: string, status = 400) => failed(request, 'Experience', message, status,
    { href: experiencePath, label: 'Back to experience' });
  const form = await readEditorForm(request, error);
  if (form instanceof Response) return form;
  const stale = () => error('The timeline changed. Reload before saving.', 409);
  const config = await loadExperience(env);
  if (form.get('revision') !== config.revision) return stale();
  const before = assets(config);
  const uploads = new Map<string, string>();
  try {
    await update(config, form, uploads);
  } catch (cause) {
    if (cause instanceof InvalidWork) return error(cause.message);
    throw cause;
  }
  if (Buffer.byteLength(JSON.stringify(config)) > 240 * 1024) return error('Shorten the timeline before saving.');
  const clear = (key: string) => database(env, 'save', { key, value: null }).catch(() => console.error('Unused experience asset could not be cleared.'));
  if (uploads.size) {
    // Publish the new references only after all of the files are available.
    const results = await Promise.allSettled([...uploads].map(([key, value]) => database(env, 'save', { key, value })));
    const failedUpload = results.some(result => result.status === 'rejected');
    if (failedUpload || (await loadExperience(env)).revision !== config.revision) {
      await Promise.all([...uploads.keys()].map(clear));
      return failedUpload ? error('Upload failed. Please try again.', 503) : stale();
    }
  }
  config.revision = crypto.randomUUID();
  await database(env, 'save', { key: 'experience', value: config });
  const after = assets(config);
  await Promise.all([...before].filter(key => !after.has(key)).map(clear));
  return succeeded(request, experiencePath + '?saved=1');
}
