import 'server-only';

export interface AppEnv {
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SUPABASE_WORKER_KEY: string;
  INBOX_OWNER_EMAIL: string;
  GMAIL_SIGNING_SECRET: string;
  delivery: 'live' | 'simulated' | 'disabled';
}

const loopbackHosts = ['127.0.0.1', 'localhost', '[::1]'];

function assertDestination(value: string, hosted: boolean) {
  let url: URL | undefined;
  try { url = new URL(value); } catch { /* rejected below */ }
  const plain = !!url && !url.username && !url.password;
  if (hosted) {
    if (!plain || url!.protocol !== 'https:') throw new Error('SUPABASE_URL must be an https URL when hosted');
  } else if (!plain || url!.protocol !== 'http:' || !loopbackHosts.includes(url!.hostname)) {
    // Never print the value: it may carry credentials.
    throw new Error('SUPABASE_URL must be a loopback address outside hosting');
  }
}

export function readEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  const hosted = source.NODE_ENV === 'production' && (source.VERCEL === '1' || source.DEPLOYMENT_TARGET === 'hosted');
  const url = source.SUPABASE_URL || '';
  if (url) assertDestination(url, hosted);
  // Production values are easily shared with previews by mistake, so a preview has to say it has its own project.
  if (url && hosted && source.VERCEL_ENV === 'preview' && source.PREVIEW_DATABASE !== 'separate')
    throw new Error('Preview deployments need PREVIEW_DATABASE=separate and their own Supabase project');
  let delivery: AppEnv['delivery'] = 'disabled';
  if (hosted) {
    if (!source.VERCEL_ENV || source.VERCEL_ENV === 'production') delivery = 'live';
  } else if (source.GOOGLE_DELIVERY === 'simulated') delivery = 'simulated';
  return {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: source.SUPABASE_PUBLISHABLE_KEY || '',
    SUPABASE_WORKER_KEY: source.SUPABASE_WORKER_KEY || '',
    INBOX_OWNER_EMAIL: source.INBOX_OWNER_EMAIL || '',
    GMAIL_SIGNING_SECRET: source.GMAIL_SIGNING_SECRET || '',
    delivery,
  };
}
