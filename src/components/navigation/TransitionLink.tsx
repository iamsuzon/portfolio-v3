'use client';

import { useRouter } from 'next/navigation';
import { type ComponentProps, type ReactNode, useEffect } from 'react';
import { useNavigate } from '@/components/navigation/TransitionProvider';
import { plainClick } from '@/hooks/dom';

export function TransitionLink({ href, onClick, ...props }: Omit<ComponentProps<'a'>, 'href'> & { href: string }): ReactNode {
  const router = useRouter();
  const navigate = useNavigate();

  useEffect(() => {
    if (href.startsWith('/') && !href.startsWith('//')) router.prefetch(href.split('#')[0] || '/');
  }, [href, router]);

  return (
    <a {...props} href={href} onClick={event => {
      onClick?.(event);
      // The native event knows whether the handler above prevented the click.
      if (!plainClick(event.nativeEvent) || (props.target && props.target !== '_self') || props.download != null) return;
      const url = new URL(href, location.href);
      if (url.origin !== location.origin) return;
      // A jump within this page is the browser's job.
      if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
      event.preventDefault();
      navigate(href);
    }} />
  );
}
