import type { MetadataRoute } from 'next';
import { siteUrl } from '@/data/site';
import { publishedWork } from '@/lib/server/work';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const items = await publishedWork();
  return ['/', '/work', ...items.map(item => `/work/${item.slug}`)].map(path => ({ url: siteUrl + path }));
}
