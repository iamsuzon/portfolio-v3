// Routing and headers only. Pages and handlers check the owner's session themselves.
import { adminPaths, isWorkPath } from '@/data/work-management';
import { NextResponse, type NextRequest } from 'next/server';

const noStore = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

const refuse = (status: number, message: string) => new NextResponse(message, { status, headers: noStore });

function policy(nonce: string, uploads: boolean) {
  const development = process.env.NODE_ENV === 'development';
  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    // The development server injects styles without a nonce.
    `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "font-src 'self'", uploads ? "img-src 'self' blob:" : "img-src 'self'", "connect-src 'self'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/inbox' || pathname.startsWith('/inbox/') || pathname.startsWith('/api/internal/'))
    return refuse(404, 'Not found');
  if (!adminPaths.includes(pathname)) return refuse(404, 'Not found');

  if (request.method === 'POST') {
    if (pathname === '/admin') return refuse(403, 'Forbidden');
    const url = request.nextUrl.clone();
    url.pathname = '/api/internal/admin/' + pathname.slice('/admin/'.length);
    return NextResponse.rewrite(url);
  }
  if (request.method !== 'GET' || pathname === '/admin/logout') return refuse(405, 'Method not allowed');

  const nonce = btoa(crypto.randomUUID());
  const value = policy(nonce, isWorkPath(pathname) || pathname === '/admin/about' || pathname === '/admin/experience');
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  // Next reads the nonce from the request's policy and adds it to its own scripts.
  headers.set('Content-Security-Policy', value);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', value);
  response.headers.set('Cache-Control', noStore['Cache-Control']);
  response.headers.set('Referrer-Policy', 'same-origin');
  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/admin', '/inbox/:path*', '/inbox', '/api/internal/:path*'],
};
