import 'server-only';
import { cache } from 'react';
import { allWork, type WorkItem } from '@/data/portfolio';
import type { Catalog } from '@/data/work-management';
import { database } from './database';
import { readEnv, type AppEnv } from './env';

// A missing setting is a fresh installation. An empty collection is intentional.
export async function loadCatalog(env: AppEnv): Promise<Catalog> {
  const { value } = await database<{ value: Catalog | null }>(env, 'read', { key: 'portfolio' });
  return value ?? { revision: 'initial', items: allWork.map(item => ({ ...item, published: true })) };
}

// Share a single snapshot between metadata and rendering, only within this request.
export const publishedWork = cache(async (): Promise<WorkItem[]> => {
  try {
    const env = readEnv();
    if (!env.SUPABASE_URL) return allWork;
    return (await loadCatalog(env)).items.filter(item => item.published);
  } catch {
    // Never republish previously removed items on a database outage.
    return [];
  }
});

export async function publishedDetail(slug: string) {
  const list = await publishedWork();
  const item = list.find(entry => entry.slug === slug);
  if (!item) return;
  const group = list.filter(entry => entry.collection === item.collection);
  const index = group.indexOf(item);
  const adjacent = (offset: number) => group.length > 1 ? group[(index + group.length + offset) % group.length] : undefined;
  return { item, previous: adjacent(-1), next: adjacent(1) };
}
