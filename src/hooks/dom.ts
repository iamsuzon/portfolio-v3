// Small browser helpers shared by the interaction components.

/** Sent after a client navigation has positioned the new page. */
export const ARRIVED = 'portfolio:arrived';

export const entranceTiming = { duration: 340, easing: 'cubic-bezier(.2,.75,.22,1)' };

export const reducedMotionQuery = () => matchMedia('(prefers-reduced-motion: reduce)');

export const isDetail = (path: string) => /^\/work\/[^/]+\/?$/.test(path);

export function plainClick(event: Pick<MouseEvent, 'defaultPrevented' | 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>) {
  return !event.defaultPrevented && !event.button && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function inView(element: Element) {
  const box = element.getBoundingClientRect();
  return box.bottom > 0 && box.top < innerHeight;
}
