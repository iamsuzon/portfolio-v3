import { ARRIVED, reducedMotionQuery } from './dom';

/** Ease wheel input on the public document while keeping real browser scroll positions. */
export function smoothScroll() {
  const reduced = reducedMotionQuery();
  const root = document.documentElement;
  const controller = new AbortController();
  const { signal } = controller;
  let frame: number | null = null;
  let position = 0;
  let target = 0;
  let previous = 0;
  let decay = 0;

  function stop() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
  }

  function step(now: number) {
    frame = null;
    // Yield to browser restoration, focus jumps and other changes to the scroll position.
    if (Math.abs(scrollY - position) > 1 || root.hasAttribute('data-page-transition')) return;
    const elapsed = Math.max(4, now - previous);
    previous = now;
    position += (target - position) * (1 - Math.exp(-elapsed / decay));
    if (Math.abs(target - position) < 0.5) position = target;
    window.scrollTo({ top: position, behavior: 'instant' });
    if (position !== target) frame = requestAnimationFrame(step);
  }

  function wheel(event: WheelEvent) {
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? innerHeight : 1;
    const delta = event.deltaY * unit;
    if (!event.cancelable || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        !delta || Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
        root.hasAttribute('data-page-transition') || document.querySelector('dialog[open]') ||
        (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], nav.open'))) {
      stop();
      return;
    }
    const y = scrollY;
    // Small, frequent trackpad deltas need much less smoothing than a wheel notch.
    const smoothing = 24 + Math.min(1, Math.abs(delta) / 100) * 48;
    // Discard momentum immediately on reversal. Accumulate consecutive ticks in the same direction.
    if (frame === null || Math.abs(y - position) > 1 || (target - position) * delta < 0) {
      position = target = y;
      previous = performance.now();
      decay = smoothing;
    } else {
      decay += (smoothing - decay) * 0.25;
    }
    const max = Math.max(0, root.scrollHeight - root.clientHeight);
    target = Math.max(0, Math.min(max, target + delta));
    if (target === y) return stop();
    event.preventDefault();
    frame ??= requestAnimationFrame(step);
  }

  function syncPreference() {
    stop();
    if (reduced.matches) window.removeEventListener('wheel', wheel);
    else window.addEventListener('wheel', wheel, { passive: false, signal });
  }
  syncPreference();
  reduced.addEventListener('change', syncPreference, { signal });
  for (const event of ['pointerdown', 'touchstart', 'keydown', 'click', 'focusin', 'popstate', 'hashchange', 'pagehide', 'resize', ARRIVED]) {
    window.addEventListener(event, stop, { passive: true, capture: true, signal });
  }
  return () => {
    stop();
    controller.abort();
  };
}
