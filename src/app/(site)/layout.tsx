import type { ReactNode } from 'react';
import { PageEffects } from '@/components/navigation/PageEffects';
import { TransitionProvider } from '@/components/navigation/TransitionProvider';
import { RetroMode } from '@/components/sections/RetroMode';
import '@fontsource/jersey-10/latin-400.css';
import '@/styles/retro.css';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <TransitionProvider>
      <a className="skip" href="#main">Skip to content</a>
      <RetroMode>{children}</RetroMode>
      <PageEffects />
    </TransitionProvider>
  );
}
