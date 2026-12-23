import 'server-only';

export const noStore = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

const escapeHTML = (value: string) => value.replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[ch]!);

/** Behind Next, request.url does not carry the public origin, so build it from the headers. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  const url = new URL(request.url);
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || url.protocol.slice(0, -1);
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host') || url.host;
  try {
    return new URL(`${proto}://${host}`).origin === origin;
  } catch {
    return false;
  }
}

/** Reads the body as text, or returns null as soon as it is known to exceed `max` bytes. */
export async function readLimited(request: Request, max: number): Promise<string | null> {
  const bytes = await readBytes(request, max);
  return bytes && new TextDecoder().decode(bytes);
}

async function readBytes(request: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get('content-length')) > max) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

export async function readEditorForm(request: Request, error: (message: string, status?: number) => Response) {
  const type = request.headers.get('content-type') ?? '';
  if (!/^(multipart\/form-data|application\/x-www-form-urlencoded)(;|$)/i.test(type)) return error('Unsupported form.', 415);
  const bytes = await readBytes(request, 4 * 1024 * 1024).catch(() => null);
  if (!bytes) return error('Keep uploads below 4 MB per save.', 413);
  const form = await new Response(bytes, { headers: { 'Content-Type': type } }).formData().catch(() => null);
  if (!form) return error('Check your form and try again.');
  return form;
}

export interface PageLink { href: string; label: string }

/** A script-free page for visitors and owners without JavaScript. */
export function resultPage(title: string, message: string, status: number, link: PageLink): Response {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${escapeHTML(title)} — DevSuzon</title>
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/result.css"></head>
<body><main class="wrap inbox"><a class="logo" href="/">DevSuzon</a><h1>${escapeHTML(title)}</h1><p>${escapeHTML(message)}</p><a class="button" href="${escapeHTML(link.href)}">${escapeHTML(link.label)}</a></main></body></html>`, {
    status,
    headers: {
      ...noStore,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      'Referrer-Policy': 'no-referrer',
    },
  });
}

const wantsJson = (request: Request) => !!request.headers.get('accept')?.includes('application/json');

/** A successful admin write: JSON for the enhanced form, a 303 otherwise. */
export function succeeded(request: Request, location: string, cookie?: string): Response {
  const headers = new Headers(noStore);
  if (cookie) headers.set('Set-Cookie', cookie);
  if (wantsJson(request)) return Response.json({ ok: true, location }, { headers });
  headers.set('Location', location);
  return new Response(null, { status: 303, headers });
}

export function failed(request: Request, title: string, message: string, status: number, link: PageLink): Response {
  if (wantsJson(request)) return Response.json({ ok: false, message }, { status, headers: noStore });
  return resultPage(title, message, status, link);
}
