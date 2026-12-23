import 'server-only';
import sharp from 'sharp';
import type { CoverImage, WorkItem } from '@/data/portfolio';

export class InvalidWork extends Error {}
export const mediaPath = '/api/work-images/';

export function imageSources(item: WorkItem) {
  const sources = item.screens.map(screen => screen.src);
  if (item.cover.type === 'image') sources.push(item.cover.image.src);
  return sources.filter(src => src.startsWith(mediaPath));
}

// Only serve re-encoded still images. Keep each independent settings record
// below the local backend's 256 KiB JSON limit, including base64 expansion.
export async function prepareImage(file: File, uploads: Map<string, string>, prefix = mediaPath): Promise<CoverImage> {
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const image = sharp(bytes, { limitInputPixels: 24000000, failOn: 'error' });
    const meta = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages ?? 1) > 1) throw new Error();
    for (const size of [1920, 1400, 1000, 720]) {
      const { data, info } = await image.clone().rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: size >= 1400 ? 85 : 76 }).toBuffer({ resolveWithObject: true });
      if (data.length > 180 * 1024) continue;
      const src = prefix + crypto.randomUUID();
      uploads.set(src, data.toString('base64'));
      return { src, width: info.width, height: info.height };
    }
  } catch {
    throw new InvalidWork('Choose a valid still JPEG, PNG or WebP image up to 24 megapixels.');
  }
  throw new InvalidWork('This image is too complex to compress. Try a smaller image.');
}
