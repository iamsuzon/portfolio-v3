import 'server-only';
import type { CoverImage } from '@/data/portfolio';
import { linkedinUrl } from '@/data/site';
import { database } from './database';
import { readEnv, type AppEnv } from './env';
import { failed, readEditorForm, succeeded } from './http';
import { InvalidWork, mediaPath, prepareImage } from './work-images';

export const portraitPath = mediaPath + 'about-';
export const originalPortrait: CoverImage = { src: '/assets/suzon.webp', width: 800, height: 1000 };

export const aboutDefaults = {
  revision: 'initial',
  visible: true,
  heading: 'Behind the code',
  bio: [
    'I’m Mazharul Islam Suzon, a Full-Stack Engineer based in Dhaka. I lead the team behind Matjar, an e-commerce platform for merchants across the UAE.',
    'I’ve grown a development team from three to eight people while continuing to write production code. That means I can help you plan a release and work through the details with your engineers.',
  ],
  toolsHeading: 'Tools I work with',
  tools: ['TypeScript', 'React', 'Next.js', 'Vue.js', 'Laravel', 'Node.js', 'PostgreSQL', 'Flutter', 'AWS'],
  portrait: originalPortrait,
  alt: 'Mazharul Islam Suzon',
  location: 'Dhaka, Bangladesh',
  timeZone: 'Asia/Dhaka',
  linkedinUrl,
  linkedinLabel: 'View my LinkedIn',
};
export type AboutConfig = typeof aboutDefaults;

export async function loadAbout(env: AppEnv): Promise<AboutConfig> {
  const { value } = await database<{ value: AboutConfig | null }>(env, 'read', { key: 'about' });
  return value ?? aboutDefaults;
}

export async function publicAbout() {
  try {
    const env = readEnv();
    const config = env.SUPABASE_URL ? await loadAbout(env) : aboutDefaults;
    return config.visible ? config : null;
  } catch {
    // An outage must not bring back a section the owner chose to hide.
    return null;
  }
}

function parseAbout(form: FormData) {
  function field(name: string, max: number, required = false) {
    const raw = form.get(name);
    const value = typeof raw === 'string' ? raw.trim() : '';
    if ((required && !value) || value.length > max || value.includes('\0'))
      throw new InvalidWork('Check the required fields and text lengths.');
    return value;
  }

  const tools = [...new Set(field('tools', 900).split(/[,\n]/).map(tool => tool.trim()).filter(Boolean))];
  if (tools.length > 24 || tools.some(tool => tool.length > 40))
    throw new InvalidWork('Enter up to 24 tools, each up to 40 characters.');
  const timeZone = field('timeZone', 80);
  if (timeZone && timeZone !== 'UTC' && !Intl.supportedValuesOf('timeZone').includes(timeZone))
    throw new InvalidWork('Select a time zone from the list or leave it blank.');
  const href = field('linkedinUrl', 500);
  const url = URL.parse(href);
  if (href && (!url || url.protocol !== 'https:' || url.username || url.password || url.port ||
      !(url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com'))))
    throw new InvalidWork('Use an HTTPS link to linkedin.com or leave the URL blank.');

  return {
    visible: form.has('visible'),
    heading: field('heading', 80, true),
    bio: field('bio', 4000, true).split(/\r?\n\s*\r?\n/).map(p => p.trim()).filter(Boolean),
    toolsHeading: field('toolsHeading', 80) || aboutDefaults.toolsHeading,
    tools,
    alt: field('alt', 160, true),
    location: field('location', 80),
    timeZone,
    linkedinUrl: url?.href ?? '',
    linkedinLabel: field('linkedinLabel', 60) || aboutDefaults.linkedinLabel,
  };
}

export async function handleAboutPost(request: Request, env: AppEnv) {
  const path = '/admin/about';
  const error = (message: string, status = 400) => failed(request, 'Behind the code', message, status,
    { href: path, label: 'Back to editor' });
  const form = await readEditorForm(request, error);
  if (form instanceof Response) return form;
  const stale = () => error('This section changed in another tab. Reload before saving.', 409);
  try {
    const current = await loadAbout(env);
    if (form.get('revision') !== current.revision) return stale();
    const fields = parseAbout(form);
    const upload = form.get('portrait');
    let portrait = current.portrait;
    if (upload instanceof File && upload.size) {
      if (form.has('restore')) return error('Choose either a new portrait or the original photo.');
      const images = new Map<string, string>();
      portrait = await prepareImage(upload, images, portraitPath);
      if ((await loadAbout(env)).revision !== current.revision) return stale();
      await database(env, 'save', { key: portrait.src, value: images.get(portrait.src) });
    } else if (form.has('restore')) {
      portrait = originalPortrait;
    }
    const value: AboutConfig = { ...fields, portrait, revision: crypto.randomUUID() };
    await database(env, 'save', { key: 'about', value });
    if (current.portrait.src.startsWith(portraitPath) && current.portrait.src !== portrait.src) {
      await database(env, 'save', { key: current.portrait.src, value: null })
        .catch(() => console.error('Unused portrait could not be cleared.'));
    }
    return succeeded(request, path + '?saved=1');
  } catch (errorThrown) {
    if (errorThrown instanceof InvalidWork) return error(errorThrown.message);
    throw errorThrown;
  }
}
