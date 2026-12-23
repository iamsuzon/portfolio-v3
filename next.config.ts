import type { NextConfig } from 'next';
import { workSlugs } from './src/data/slugs.ts';

const slugs = workSlugs.join('|');

const config: NextConfig = {
  // End-to-end tests build to their own folder so they never disturb the dev server.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  // Keep the CLI from writing AGENTS.md into the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // Serve the original artwork byte for byte.
  images: { unoptimized: true },
  // The admin page shows the Apps Script source, so ship it with the server bundle.
  outputFileTracingIncludes: {
    '/admin/google': ['./google/Code.gs'],
    '/api/resume': ['./output/pdf/mazharul-islam-suzon.pdf'],
  },
  async headers() {
    return [
      { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }] },
      { source: '/assets/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
    ];
  },
  async redirects() {
    return [
      { source: '/index', destination: '/', permanent: true },
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/work.html', destination: '/work', permanent: true },
      { source: `/:slug(${slugs})`, destination: '/work/:slug', permanent: true },
      { source: `/:slug(${slugs}).html`, destination: '/work/:slug', permanent: true },
    ];
  },
};

export default config;
