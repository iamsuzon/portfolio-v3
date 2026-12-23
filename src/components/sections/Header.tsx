'use client';

import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TransitionLink } from '@/components/navigation/TransitionLink';
import { usePreviousPath } from '@/components/navigation/TransitionProvider';
import { Logo } from '@/components/ui/Logo';
import { Icon } from '@/components/ui/icons';
import { plainClick, reducedMotionQuery } from '@/hooks/dom';
import { useSmartHeader } from '@/hooks/use-smart-header';

export function SiteHeader({ page, showAbout, showExperience }: { page: 'home' | 'archive'; showAbout: boolean; showExperience?: boolean }): ReactNode {
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  useSmartHeader(header, page);

  useEffect(() => {
    function click(event: MouseEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    function keydown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || menu.current?.getAttribute('aria-expanded') !== 'true') return;
      setOpen(false);
      menu.current.focus();
    }
    document.addEventListener('click', click);
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('click', click);
      document.removeEventListener('keydown', keydown);
    };
  }, []);

  return (
    <header ref={header}>
      <div className="wrap bar">
        <Logo href={page === 'home' ? '#top' : '/'} width={30} height={37} />
        <nav id="navigation" aria-label="Main" className={open ? 'open' : undefined}>
          {page === 'home' ? (
            <><a href="#work">Work</a><a href="#gallery">Gallery</a><a href="#services">Services</a>{showAbout && <a href="#about">About</a>}{showExperience && <a href="#experience">Experience</a>}<a href="#faq">FAQ</a></>
          ) : (
            <><TransitionLink href="/">Home</TransitionLink><a href="#gallery">Concepts</a><a href="#work">Case studies</a>{showAbout && <TransitionLink href="/#about">About</TransitionLink>}</>
          )}
        </nav>
        <div className="row">
          {page === 'home'
            ? <a className="button primary" href="#contact"><Icon name="chat" />Let’s talk</a>
            : <TransitionLink className="button primary" href="/#contact"><Icon name="chat" />Let’s talk</TransitionLink>}
          <button ref={menu} id="menu" aria-label="Menu" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(value => !value)}><span /><span /></button>
        </div>
      </div>
    </header>
  );
}

export function DetailHeader({ slug, collection }: { slug: string; collection: 'project' | 'concept' }): ReactNode {
  const header = useRef<HTMLElement>(null);
  const previousPath = usePreviousPath();
  const [fromPreview, setFromPreview] = useState(false);
  useSmartHeader(header, slug);

  // Only change the collection link for an actual visit from a preview in this tab.
  useLayoutEffect(() => {
    let visited = Boolean(history.state?.fromPreview);
    try {
      const destination = sessionStorage.getItem('previewDestination');
      sessionStorage.removeItem('previewDestination');
      if (destination === slug && history.length > 1) visited = true;
    } catch {
      visited ||= history.length > 1 && /^\/(work)?$/.test(previousPath());
    }
    if (visited) history.replaceState({ ...history.state, fromPreview: true }, '');
    // History is only known in the browser, after the server's markup is in place.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFromPreview(visited);
  }, [slug, previousPath]);

  // Keep on-page jumps from adding extra Back steps between the two views.
  useEffect(() => {
    if (!fromPreview) return;
    const focused = new Set<HTMLElement>();
    function click(event: MouseEvent) {
      const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link || !plainClick(event)) return;
      const target = document.getElementById(link.hash.slice(1));
      if (!target) return;
      event.preventDefault();
      target.tabIndex = -1;
      focused.add(target);
      target.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: reducedMotionQuery().matches ? 'instant' : 'smooth' });
    }
    document.addEventListener('click', click);
    return () => {
      document.removeEventListener('click', click);
      for (const target of focused) target.removeAttribute('tabindex');
    };
  }, [fromPreview]);

  const section = collection === 'project' ? 'work' : 'gallery';
  return (
    <header ref={header}>
      <div className="wrap bar detail-header">
        <Logo href="/" width={30} height={37} />
        <div className="row">
          <TransitionLink href={`/work#${section}`} onClick={event => {
            if (!fromPreview || !plainClick(event.nativeEvent)) return;
            event.preventDefault();
            history.back();
          }}>{fromPreview ? 'Back to preview' : `Back to ${section}`}</TransitionLink>
          <TransitionLink className="button primary" href="/#contact">Let’s talk</TransitionLink>
        </div>
      </div>
    </header>
  );
}
