import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { siteUrl } from '@/data/site';
import '@/styles/globals.css';

// No adjusted fallback face: the stylesheet falls back to plain Arial, as before.
const inter = localFont({
  src: '../../public/assets/inter.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--font-inter',
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  icons: { icon: '/assets/mark.svg' },
};

export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Browser extensions add attributes to <html> before React loads. This covers this element only, not its children.
    <html lang="en" data-scroll-behavior="smooth" className={inter.variable} suppressHydrationWarning>
      <body id="top">{children}</body>
    </html>
  );
}
