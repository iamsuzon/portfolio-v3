import type { ReactNode } from 'react';
import { PageEffects } from '@/components/navigation/PageEffects';
import { TransitionProvider } from '@/components/navigation/TransitionProvider';

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <TransitionProvider>
      <a className="skip" href="#main">Skip to content</a>
      {children}
      <PageEffects />
    </TransitionProvider>
  );
}
