import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { database } from '@/lib/server/database';
import { readEnv } from '@/lib/server/env';
import { loadExperience } from '@/lib/server/experience';
import { noStore } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const env = readEnv();
    const { visible, showResume, resume } = await loadExperience(env);
    if (!visible || !showResume) return new Response(null, { status: 404, headers: noStore });
    const pdf = resume ? Buffer.concat(await Promise.all(resume.parts.map(async key => {
      const { value } = await database<{ value: string | null }>(env, 'read', { key });
      if (!value) throw new Error('Missing résumé data');
      return Buffer.from(value, 'base64');
    }))) : await readFile(join(process.cwd(), 'output/pdf/mazharul-islam-suzon.pdf'));
    return new Response(new Uint8Array(pdf), { headers: {
      ...noStore, 'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="Mazharul-Islam-Suzon-Resume.pdf"',
      'Content-Security-Policy': "default-src 'none'; sandbox", 'X-Robots-Tag': 'noindex',
    } });
  } catch {
    return new Response(null, { status: 503, headers: noStore });
  }
}
