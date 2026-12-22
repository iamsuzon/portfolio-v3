'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, createContext, useContext, useLayoutEffect, useState } from 'react';
import { type PageNavigation, createPageNavigation } from '@/hooks/page-navigation';

const NavigationContext = createContext<PageNavigation | null>(null);

export function TransitionProvider({ children }: { children: ReactNode }): ReactNode {
  const router = useRouter();
  const pathname = usePathname();
  const [pages] = useState(() => createPageNavigation(router, pathname));
  useLayoutEffect(() => pages.attach(), [pages]);
  // Pages restore themselves in their own layout effects, which run before this one.
  useLayoutEffect(() => pages.committed(pathname), [pages, pathname]);
  return <NavigationContext value={pages}>{children}</NavigationContext>;
}

const assign = (href: string) => location.assign(href);
const unknownPath = () => '';

export function useNavigate(): (href: string) => void {
  return useContext(NavigationContext)?.navigate ?? assign;
}

export function usePreviousPath(): () => string {
  return useContext(NavigationContext)?.previousPath ?? unknownPath;
}
