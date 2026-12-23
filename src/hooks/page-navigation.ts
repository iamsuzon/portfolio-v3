// Client navigation between the public pages: view transitions, history traversal and scroll positions.
import { startTransition } from 'react';
import { ARRIVED, entranceTiming, inView, isDetail, reducedMotionQuery } from '@/hooks/dom';
import { type PageDirection, pageDirection } from '@/lib/page-direction';

interface Router {
  push(href: string, options?: { scroll?: boolean }): void;
}
interface EntryList {
  canGoBack: boolean;
  currentEntry: { key: string; index: number } | null;
  entries(): { url: string | null }[];
}
interface Pending {
  path: string;
  late: boolean;
  place(): void;
  done(committed: boolean): void;
}

const STORE = 'scrollPositions';
// The page is frozen while a transition waits, so a slow destination gives up its animation.
const COMMIT_TIMEOUT = 1000;
const ignore = () => {};
const entryList = () => (window as unknown as { navigation?: EntryList }).navigation;
// Browsers without the Navigation API get an ID in history.state instead.
const entryKey = (): string => entryList()?.currentEntry?.key ?? history.state?.entryId ?? '';
const supportsViewTransitions = () => typeof document.startViewTransition === 'function';
const announce = () => window.dispatchEvent(new Event(ARRIVED));

function scrollToHash(hash: string) {
  const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' });
  return Boolean(target);
}

// Tab continues from the linked section or the top of the page, as it does after a full page load.
function moveFocusStart(hash: string) {
  const target = (hash && document.getElementById(decodeURIComponent(hash.slice(1)))) || document.body;
  const before = target.getAttribute('tabindex');
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.blur();
  if (before === null) target.removeAttribute('tabindex');
  else target.setAttribute('tabindex', before);
}

function previousEntryPath() {
  const list = entryList();
  if (!list?.canGoBack || !list.currentEntry) return '';
  const url = list.entries()[list.currentEntry.index - 1]?.url;
  return url ? new URL(url).pathname : '';
}

// Only pair visible artwork. At the Next link, the previous hero is usually far above the viewport.
function nameArtwork(named: HTMLElement[]) {
  const project = document.querySelector('[data-project]');
  if (project) {
    const hero = project.querySelector<HTMLElement>('.detail-hero > :last-child');
    if (hero && !inView(hero)) {
      hero.style.viewTransitionName = 'none';
      named.push(hero);
    }
    return;
  }
  for (const image of document.querySelectorAll<HTMLElement>('#gallery-grid .piece:not([hidden],.leaving-card) .mockup')) {
    if (!inView(image)) continue;
    image.style.viewTransitionName = 'gallery-' + image.closest<HTMLElement>('.piece')?.dataset.slug;
    named.push(image);
  }
}

export function createPageNavigation(router: Router, initialPath: string) {
  let rendered = initialPath;
  let previous = '';
  // The history entry that belongs to the page on screen.
  let entry = '';
  let positions = new Map<string, number>();
  let pending: Pending | null = null;
  let transition: { skip(): void; cancel(): void } | null = null;
  let fallback: Animation | null = null;
  let sequence = 0;
  // Fragment jumps create entries without router state; this is what they need.
  let routerState: { path: string; state: object } | null = null;
  const replayed = new WeakSet<Event>();

  function save() {
    positions.set(entry, scrollY);
  }

  function markEntry() {
    if (!entryKey()) history.replaceState({ ...history.state, entryId: crypto.randomUUID() }, '');
    entry = entryKey();
  }

  function persist() {
    try {
      sessionStorage.setItem(STORE, JSON.stringify([...positions]));
    } catch { /* Positions still work until the page is closed. */ }
  }

  function rememberState() {
    const state = history.state;
    if (!state?.__NA) return;
    routerState = {
      path: location.pathname,
      state: { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: state.__PRIVATE_NEXTJS_INTERNALS_TREE },
    };
  }

  // A newer move replaces whatever is still waiting or animating.
  function supersede() {
    sequence++;
    pending?.done(false);
    pending = null;
    transition?.cancel();
    fallback?.cancel();
    fallback = null;
  }

  function awaitCommit(path: string, place: () => void) {
    return new Promise<boolean>(resolve => {
      const wait: Pending = { path, place, late: false, done: committed => { clearTimeout(timer); resolve(committed); } };
      const timer = window.setTimeout(() => { wait.late = true; resolve(false); }, COMMIT_TIMEOUT);
      pending = wait;
    });
  }

  // A directional entrance also works when the browser cannot share page snapshots.
  function enter(direction: PageDirection) {
    if (reducedMotionQuery().matches) return;
    const returning = document.querySelector<HTMLElement>('dialog#viewer[open] .viewer-surface');
    const project = document.querySelector<HTMLElement>('[data-project]');
    const entering = project && history.state?.fromPreview;
    if (!returning && !entering && !direction) return;
    const content = returning || project || document.body;
    fallback = content.animate?.([
      { opacity: 0, transform: 'translateY(' + (returning || direction === 'back' ? '-24px' : '32px') + ')' },
      { opacity: 1, transform: 'translateY(0)' },
    ], entranceTiming) ?? null;
  }

  function move(direction: PageDirection, animated: boolean, go: () => Promise<boolean>) {
    const token = sequence;
    if (!animated || reducedMotionQuery().matches || !supportsViewTransitions()) {
      void go().then(committed => {
        if (!committed || token !== sequence) return;
        announce();
        if (!supportsViewTransitions()) enter(direction);
      });
      return;
    }

    const root = document.documentElement;
    const named: HTMLElement[] = [];
    const unname = () => {
      for (const element of named.splice(0)) element.style.removeProperty('view-transition-name');
    };
    if (direction) {
      root.dataset.pageTransition = 'leaving';
      nameArtwork(named);
    }
    const effect = document.startViewTransition(async () => {
      if (token !== sequence) return;
      const committed = await go();
      if (!committed) effect.skipTransition();
      if (!committed || token !== sequence) return;
      announce();
      if (!direction) return;
      unname();
      root.dataset.pageTransition = direction;
      nameArtwork(named);
    });
    const handle = {
      skip: () => effect.skipTransition(),
      cancel: () => { effect.skipTransition(); cleanup(); },
    };
    function cleanup() {
      if (transition !== handle) return;
      unname();
      delete root.dataset.pageTransition;
      transition = null;
    }
    transition = handle;
    effect.ready.catch(ignore);
    effect.updateCallbackDone.catch(ignore);
    effect.finished.then(cleanup, cleanup);
  }

  function navigate(href: string) {
    const url = new URL(href, location.href);
    if (url.origin !== location.origin) return location.assign(url.href);
    const path = url.pathname;
    const target = path + url.search + url.hash;
    if (path === rendered) {
      supersede();
      if (url.hash) location.hash = url.hash;
      else startTransition(() => router.push(target));
      return;
    }
    // Use the actual Gallery entry when available so Back restores its scroll position.
    if (rendered === '/work' && path === '/' && url.hash === '#gallery' && previousEntryPath() === '/') {
      return history.back();
    }
    supersede();
    const direction = pageDirection(rendered, path);
    const fromPreview = isDetail(path) && document.querySelector('dialog#viewer[open]') !== null;
    save();
    const place = () => {
      if (!scrollToHash(url.hash)) window.scrollTo({ top: 0, behavior: 'instant' });
      moveFocusStart(url.hash);
    };
    move(direction, Boolean(direction) || fromPreview, () => {
      const committed = awaitCommit(path, place);
      startTransition(() => router.push(target, { scroll: false }));
      return committed;
    });
  }

  function popstate(event: PopStateEvent) {
    if (replayed.has(event)) return;
    const path = location.pathname;
    // Saved under the entry still on screen, before anything scrolls.
    save();
    if (path === rendered) {
      supersede();
      if (!event.state || entryKey() === entry) {
        // A jump to a section, not a move through history. The browser scrolls there by itself.
        if (!event.state && routerState?.path === path) history.replaceState(routerState.state, '');
        markEntry();
        return;
      }
      markEntry();
      const top = positions.get(entry);
      if (top !== undefined) {
        window.scrollTo({ top, behavior: 'instant' });
        // Back can interrupt a smooth fragment jump with a scroll frame still queued.
        const token = sequence;
        requestAnimationFrame(() => {
          if (sequence === token && scrollY !== top) window.scrollTo({ top, behavior: 'instant' });
        });
      }
      return;
    }
    if (!event.state) {
      // Without router state the router would keep showing the old page.
      event.stopImmediatePropagation();
      return location.reload();
    }
    supersede();
    const direction = pageDirection(rendered, path);
    const preview = isDetail(rendered)
      ? !isDetail(path) && Boolean(event.state.previewState)
      : isDetail(path) && Boolean(event.state.fromPreview);
    const key = entryKey();
    const hash = location.hash;
    const place = () => {
      const top = positions.get(key);
      if (top !== undefined) window.scrollTo({ top, behavior: 'instant' });
      else if (!scrollToHash(hash)) window.scrollTo({ top: 0, behavior: 'instant' });
    };
    // Some browsers already animate a swipe back; a second animation would replay the page.
    const shown = (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition;
    const animated = !shown && (Boolean(direction) || preview);

    if (animated && !reducedMotionQuery().matches && supportsViewTransitions()) {
      // Hold the router back until the old page has been captured.
      event.stopImmediatePropagation();
      move(direction, true, () => {
        const committed = awaitCommit(path, place);
        const replay = new PopStateEvent('popstate', { state: history.state });
        replayed.add(replay);
        window.dispatchEvent(replay);
        return committed;
      });
      return;
    }
    // The router's own listener runs next.
    const token = sequence;
    void awaitCommit(path, place).then(committed => {
      if (!committed || token !== sequence) return;
      announce();
      if (!shown && !supportsViewTransitions()) enter(direction);
    });
  }

  /** Call from a layout effect whenever the router's pathname changes. */
  function committed(pathname: string) {
    if (pathname !== rendered) {
      previous = rendered;
      rendered = pathname;
      markEntry();
    }
    rememberState();
    if (pending?.path !== pathname) return;
    const wait = pending;
    pending = null;
    wait.place();
    wait.done(true);
    if (wait.late) announce();
  }

  /** The page before the one being rendered. Safe to read from a page's layout effects. */
  function previousPath() {
    return location.pathname !== rendered ? rendered : previous;
  }

  function attach() {
    const reduced = reducedMotionQuery();
    markEntry();
    try {
      positions = new Map([...JSON.parse(sessionStorage.getItem(STORE) || '[]'), ...positions]);
    } catch { /* Start with an empty list. */ }

    const manual = () => { history.scrollRestoration = 'manual'; };
    // Leave the browser's own restoration of a reloaded page alone.
    if (document.readyState === 'complete') manual();
    else window.addEventListener('load', manual, { once: true });

    const skip = () => transition?.skip();
    const settle = () => {
      skip();
      if (reduced.matches) fallback?.cancel();
    };
    const pagehide = () => {
      save();
      persist();
      skip();
      history.scrollRestoration = 'auto';
    };
    // Capture runs before the router's listener, whatever order they were added in.
    window.addEventListener('popstate', popstate, true);
    window.addEventListener('resize', skip);
    window.addEventListener('pagehide', pagehide);
    window.addEventListener('pageshow', manual);
    reduced.addEventListener('change', settle);
    return () => {
      window.removeEventListener('popstate', popstate, true);
      window.removeEventListener('resize', skip);
      window.removeEventListener('pagehide', pagehide);
      window.removeEventListener('pageshow', manual);
      window.removeEventListener('load', manual);
      reduced.removeEventListener('change', settle);
      supersede();
      history.scrollRestoration = 'auto';
    };
  }

  return { navigate, committed, previousPath, attach };
}

export type PageNavigation = ReturnType<typeof createPageNavigation>;
