import 'server-only';
import type { FormConfig } from '@/data/form-config-type';
import { database } from './database';
import type { AppEnv } from './env';

export const formDefaults: FormConfig = {
  enabled: true, title: 'Start a conversation', label: 'Send message',
  intro: 'Tell me what you have in mind. I usually reply within one or two days.',
  placeholder: 'What are you building, and when do you want to launch?',
  confirmation: 'Thanks for reaching out. I usually reply by email within one or two days.',
  topics: ['Full-stack development', 'Technical leadership', 'Fractional CTO', 'Something else'],
  limit: 1100,
};

/** The editable text settings, with their labels and maximum lengths. */
export const formFields = [
  ['title', 'Form heading', 60], ['label', 'Send button text', 24],
  ['intro', 'Introduction', 220], ['placeholder', 'Project details placeholder', 160],
  ['confirmation', 'Success message', 220],
] as const;

export async function formConfig(env: AppEnv): Promise<FormConfig> {
  const { value } = await database<{ value?: Partial<FormConfig> | null }>(env, 'read', { key: 'form' });
  return { ...formDefaults, ...value };
}

/** Keeps the public pages readable if the database is temporarily unreachable. */
export async function publicFormConfig(env: AppEnv): Promise<FormConfig> {
  try {
    return await formConfig(env);
  } catch {
    return { ...formDefaults, enabled: false };
  }
}

export function parseFormSettings(input: URLSearchParams): { config: FormConfig; valid: boolean } {
  const config: FormConfig = {
    enabled: input.has('enabled'), title: '', label: '', intro: '', placeholder: '', confirmation: '',
    limit: Number(input.get('limit')),
    topics: [...new Set((input.get('topics') || '').split(/\r?\n/).map(topic => topic.trim()).filter(Boolean))],
  };
  let valid = true;
  for (const [key, , max] of formFields) {
    config[key] = (input.get(key) || '').trim();
    if (!config[key] || config[key].length > max || /[\x00-\x1f]/.test(config[key])) valid = false;
  }
  if (!Number.isInteger(config.limit) || config.limit < 100 || config.limit > 2500 ||
      !config.topics.length || config.topics.length > 12 ||
      config.topics.some(topic => topic.length > 60 || /[\x00-\x1f]/.test(topic))) valid = false;
  return { config, valid };
}
