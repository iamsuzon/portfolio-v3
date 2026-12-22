import { findWork, neighbors } from '@/data/portfolio';

export type PageDirection = 'next' | 'back' | '';

const slugOf = (path: string) => /^\/work\/([^/]+)\/?$/.exec(path)?.[1];

// The portfolio and All work are neighbors, just like adjacent project pages.
export function pageDirection(from: string, to: string): PageDirection {
  if (from === '/' && to === '/work') return 'next';
  if (from === '/work' && to === '/') return 'back';
  const source = slugOf(from);
  const target = slugOf(to);
  if (!source || !target || !findWork(source) || !findWork(target)) return '';
  const { previous, next } = neighbors(target);
  if (previous.slug === source) return 'next';
  if (next.slug === source) return 'back';
  return '';
}
