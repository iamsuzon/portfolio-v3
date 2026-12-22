import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ReloadOnRestore } from '@/components/admin/ReloadOnRestore';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <main className="wrap inbox admin">
      {children}
      <ReloadOnRestore />
    </main>
  );
}
