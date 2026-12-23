import type { WorkItem } from './portfolio';

export const collections = {
  '/admin/projects': {
    collection: 'project', singular: 'project',
    categories: { commerce: 'E-commerce', saas: 'SaaS', mobile: 'Mobile' },
  },
  '/admin/gallery': {
    collection: 'concept', singular: 'concept',
    categories: { website: 'Website', dashboard: 'Dashboard', mobile: 'Mobile app' },
  },
} as const;

export type WorkPath = keyof typeof collections;
export type ManagedItem = WorkItem & { published: boolean };
export interface Catalog { revision: string; items: ManagedItem[] }
export const isWorkPath = (path: unknown): path is WorkPath =>
  typeof path === 'string' && Object.hasOwn(collections, path);

export const adminPaths = ['/admin', '/admin/login', '/admin/logout', '/admin/about', '/admin/experience', '/admin/form', '/admin/google', ...Object.keys(collections)];
