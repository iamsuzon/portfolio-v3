// The grid and the dialog take turns owning the same artwork as the detail page.
import { entranceTiming, inView, reducedMotionQuery } from '@/hooks/dom';

export type PreviewStep = 'next' | 'previous';

export function createPreviewMotion() {
  let active: { transition: ViewTransition; update(): void; drop(): void } | null = null;
  let fallback: Animation | null = null;
  let closing: HTMLDialogElement | null = null;

  function clearSource() {
    document.querySelector('.preview-source')?.classList.remove('preview-source');
    delete document.documentElement.dataset.previewTransition;
    active = null;
  }

  /** Completes whatever is animating. Call from event handlers, not while React renders. */
  function finish() {
    if (active) {
      active.transition.skipTransition();
      active.update();
      clearSource();
    }
    fallback?.cancel();
    fallback = null;
    if (closing?.open) closing.close();
    closing = null;
  }

  /** Stops animating without applying anything, for a page that is going away. */
  function abort() {
    if (active) {
      active.drop();
      active.transition.skipTransition();
      clearSource();
    }
    fallback?.cancel();
    fallback = null;
    closing = null;
  }

  function animate(kind: string, change: () => void) {
    document.documentElement.dataset.previewTransition = kind;
    // Rapid taps can arrive before the browser captures the old frame.
    // Complete each change once, even when its animation is interrupted.
    let pending: (() => void) | null = change;
    const update = () => {
      const apply = pending;
      pending = null;
      apply?.();
    };
    const transition = document.startViewTransition(update);
    active = { transition, update, drop: () => { pending = null; } };
    const cleanup = () => {
      if (active?.transition === transition) clearSource();
    };
    transition.ready.catch(() => {});
    transition.finished.then(cleanup, cleanup);
  }

  /** Opens the dialog with `open`, or closes it when `open` is null. */
  function toggle(viewer: HTMLDialogElement, card: HTMLElement | null, open: (() => void) | null) {
    if (closing) return;
    finish();
    const change = open || (() => viewer.close());
    if (reducedMotionQuery().matches) return change();

    if (typeof document.startViewTransition === 'function') {
      const art = card?.querySelector('.cover, .mockup');
      if (art && inView(art)) card!.classList.add('preview-source');
      return animate(open ? 'open' : 'close', change);
    }

    if (!viewer.animate) return change();
    open?.();
    closing = open ? null : viewer;
    const frames = [{ opacity: 0, transform: 'translateY(32px)' }, { opacity: 1, transform: 'translateY(0)' }];
    const animation = viewer.animate(open ? frames : frames.reverse(), { ...entranceTiming, fill: 'both' });
    fallback = animation;
    animation.onfinish = () => {
      if (fallback === animation) finish();
    };
  }

  /** Replaces the dialog's content. Call `finish` first. */
  function step(panel: HTMLElement, kind: PreviewStep, change: () => void) {
    if (reducedMotionQuery().matches) return change();
    if (typeof document.startViewTransition === 'function') return animate(kind, change);
    change();
    fallback = panel.animate?.([
      { opacity: 0, transform: kind === 'next' ? 'translateY(32px)' : 'translateY(-24px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], entranceTiming) ?? null;
  }

  return { finish, abort, toggle, step, isClosing: () => closing !== null };
}
