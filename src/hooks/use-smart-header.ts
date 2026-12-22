import { type RefObject, useLayoutEffect } from 'react';
import { ARRIVED, reducedMotionQuery } from '@/hooks/dom';

/** Hides the header while scrolling down, marks the active section and publishes --header-height. */
export function useSmartHeader(ref: RefObject<HTMLElement | null>, page: string) {
  useLayoutEffect(() => {
    const header = ref.current;
    if (!header) return;
    const root = document.documentElement;
    const reduced = reducedMotionQuery();
    const links = [...header.querySelectorAll<HTMLAnchorElement>('nav a[href^="#"],.primary[href^="#"]')];
    const sections = links.map(link => document.getElementById(link.hash.slice(1)));
    let height = 0;
    let active: HTMLAnchorElement | null = null;
    let frame: number | null = null;
    let release: number | undefined;
    let pivot = scrollY;
    let jumping = false;

    function update() {
      frame = null;
      const max = Math.max(0, root.scrollHeight - innerHeight);
      const y = Math.max(0, Math.min(scrollY, max));
      const pinned = y <= height || jumping || reduced.matches ||
        header!.querySelector('nav.open,:focus-visible');
      const line = Math.max(height + 12, innerHeight * .3);
      let current: HTMLAnchorElement | null = null;
      sections.forEach((section, index) => {
        if (section && (section.getBoundingClientRect().top <= line || (max && y >= max - 1))) current = links[index]!;
      });

      // Accumulate small scrolls but ignore jitter and overscroll at the ends.
      if (pinned || Math.abs(y - pivot) >= 10) {
        header!.classList.toggle('tucked', !pinned && y > pivot);
        pivot = y;
      }
      header!.classList.toggle('raised', y > 0);
      if (active !== current) {
        active?.removeAttribute('aria-current');
        (current as HTMLAnchorElement | null)?.setAttribute('aria-current', 'location');
        active = current;
      }
    }
    function queue() {
      frame ??= requestAnimationFrame(update);
    }
    function measure() {
      height = header!.offsetHeight;
      root.style.setProperty('--header-height', height + 'px');
      queue();
    }
    function onScroll() {
      if (jumping) {
        clearTimeout(release);
        release = window.setTimeout(() => { jumping = false; }, 150);
      }
      queue();
    }
    // Keep the navigation visible throughout a smooth anchor jump.
    function onClick(event: MouseEvent) {
      if (!(event.target as Element).closest('a[href^="#"]') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      jumping = true;
      onScroll();
    }
    const interrupt = () => { jumping = false; };
    const reveal = () => header.classList.remove('tucked');
    function arrive() {
      pivot = scrollY;
      reveal();
      measure();
    }
    const interruptions = ['wheel', 'touchstart', 'keydown'];
    document.addEventListener('click', onClick);
    for (const type of interruptions) window.addEventListener(type, interrupt, { passive: true });
    header.addEventListener('focusin', reveal);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', arrive);
    window.addEventListener(ARRIVED, arrive);
    reduced.addEventListener('change', queue);
    const observer = window.ResizeObserver ? new ResizeObserver(measure) : null;
    observer?.observe(header);
    const main = document.querySelector('main');
    if (main) observer?.observe(main);
    measure();

    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      clearTimeout(release);
      observer?.disconnect();
      document.removeEventListener('click', onClick);
      for (const type of interruptions) window.removeEventListener(type, interrupt);
      header.removeEventListener('focusin', reveal);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pageshow', arrive);
      window.removeEventListener(ARRIVED, arrive);
      reduced.removeEventListener('change', queue);
      active?.removeAttribute('aria-current');
      header.classList.remove('tucked', 'raised');
      root.style.removeProperty('--header-height');
    };
  }, [ref, page]);
}
