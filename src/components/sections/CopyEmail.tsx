'use client';

import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/icons';
import { email } from '@/data/site';
import { useCopyStatus } from '@/hooks/use-copy-status';

export function CopyEmail(): ReactNode {
  const [status, copy] = useCopyStatus('');
  return (
    <>
      <button id="copy-email" aria-label="Copy email address" onClick={() => copy(email, 'Copied')}><Icon name="copy" /></button>
      <span role="status" id="copy-status">{status}</span>
    </>
  );
}
