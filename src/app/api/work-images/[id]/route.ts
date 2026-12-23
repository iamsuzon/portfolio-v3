import { loadAbout, portraitPath } from '@/lib/server/about';
import { requestSession } from '@/lib/server/auth';
import { database } from '@/lib/server/database';
import { readEnv } from '@/lib/server/env';
import { loadExperience, logoPath } from '@/lib/server/experience';
import { noStore } from '@/lib/server/http';
import { loadCatalog } from '@/lib/server/work';
import { imageSources, mediaPath } from '@/lib/server/work-images';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const missing = () => new Response(null, { status: 404, headers: noStore });
  if (!/^(?:about-|experience-)?[a-f0-9-]{36}$/.test(id)) return missing();
  try {
    const env = readEnv();
    const src = mediaPath + id;
    let visible: boolean;
    if (src.startsWith(logoPath)) {
      const config = await loadExperience(env);
      const item = config.entries.find(entry => entry.logo?.src === src);
      if (!item) return missing();
      visible = config.visible && item.published;
    } else if (src.startsWith(portraitPath)) {
      const about = await loadAbout(env);
      if (about.portrait.src !== src) return missing();
      visible = about.visible;
    } else {
      const item = (await loadCatalog(env)).items.find(entry => imageSources(entry).includes(src));
      if (!item) return missing();
      visible = item.published;
    }
    if (!visible && !await requestSession(request, env)) return missing();
    const { value } = await database<{ value: string | null }>(env, 'read', { key: src });
    if (!value) return missing();
    return new Response(Buffer.from(value, 'base64'), { headers: { ...noStore, 'Content-Type': 'image/webp' } });
  } catch {
    return new Response(null, { status: 503, headers: noStore });
  }
}
