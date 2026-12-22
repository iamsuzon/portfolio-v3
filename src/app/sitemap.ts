import type { MetadataRoute } from 'next';
import { siteUrl } from '@/data/site';
import { workSlugs } from '@/data/slugs';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/work', ...workSlugs.map(slug => `/work/${slug}`)].map(path => ({ url: siteUrl + path }));
}
