'use client';

/* eslint-disable @next/next/no-img-element -- zoom needs the original image at its natural size */
import { type MouseEvent, type ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Artwork } from '@/components/gallery/Artwork';
import { Icon } from '@/components/ui/icons';
import type { WorkItem } from '@/data/portfolio';
import { entranceTiming, inView, reducedMotionQuery } from '@/hooks/dom';
import { useHydrated } from '@/hooks/use-hydrated';

type ChangeKind = 'open' | 'close' | 'next' | 'previous';
type Point = { x: number; y: number };

interface Controls {
  open(index: number, event: MouseEvent<HTMLElement>): void;
  navigate(step: number): void;
  close(): void;
  zoom(change: 'in' | 'out' | 'reset'): void;
}

interface LightboxValue {
  item: WorkItem;
  controls: { current: Controls | null };
  triggers: { current: Map<number, HTMLElement> };
}

const LightboxContext = createContext<LightboxValue | null>(null);

/** Zoom, pan, pinch, swipe and the transitions of one dialog. */
function setupLightbox(box: HTMLDialogElement, triggers: Map<number, HTMLElement>, total: number, show: (index: number) => void) {
  const root = document.documentElement;
  const reduced = reducedMotionQuery();
  const find = <T extends HTMLElement>(selector: string) => box.querySelector<T>(selector)!;
  const stage = find('.light-stage');
  const media = find('.light-media');
  const pointers = new Map<number, Point>();
  let index = 0;
  let opener: HTMLElement | null = null;
  let transition: { finish(): void; abort(): void } | null = null;
  let gesture: { start: Point; swipe: boolean } | null = null;
  let scale = 1;
  let x = 0;
  let y = 0;
  const clamp = (n: number, limit: number) => Math.min(limit, Math.max(-limit, n));

  function render() {
    x = clamp(x, Math.max(0, (media.offsetWidth * scale - stage.clientWidth) / 2));
    y = clamp(y, Math.max(0, (media.offsetHeight * scale - stage.clientHeight) / 2));
    media.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    stage.classList.toggle('zoomed', scale > 1);
    find('#zoom-reset').textContent = Math.round(scale * 100) + '%';
    find<HTMLButtonElement>('#zoom-out').disabled = scale <= 1;
    find<HTMLButtonElement>('#zoom-in').disabled = scale >= 4;
  }

  // Fit both portrait device screenshots and the wide, composed cover in the available space.
  function fit() {
    const image = media.firstElementChild;
    if (!box.open || !image) return;
    const ratio = image instanceof HTMLImageElement ? image.naturalWidth / image.naturalHeight :
      image.matches('.mockup') ? 1.5 : 1.43;
    if (!ratio) return;
    const width = Math.min(stage.clientWidth, stage.clientHeight * ratio);
    media.style.width = width + 'px';
    media.style.height = width / ratio + 'px';
    render();
  }
  const observer = window.ResizeObserver ? new ResizeObserver(fit) : null;
  if (observer) observer.observe(stage);
  else window.addEventListener('resize', fit);

  function display(i: number) {
    index = (i + total) % total;
    show(index);
    const image = media.firstElementChild;
    image?.addEventListener('load', fit, { once: true });
    scale = 1;
    x = y = 0;
    if (!box.open) box.showModal();
    fit();
    render();
    // Never carry a zoom animation into the next image's snapshot.
    media.getAnimations?.().forEach(animation => animation.cancel());
    return image instanceof HTMLImageElement ? image.decode?.().catch(() => {}) : undefined;
  }

  function finish() {
    transition?.finish();
  }

  function change(kind: ChangeKind, update: () => Promise<void> | void) {
    pointers.clear();
    gesture = null;
    stage.classList.remove('dragging');
    if (reduced.matches) return void update();
    const closing = kind === 'close';
    const reverse = closing || kind === 'previous';
    // A new input may arrive before the old snapshot has been taken.
    let pending: typeof update | null = update;
    function apply() {
      const action = pending;
      pending = null;
      return action?.();
    }
    if (typeof document.startViewTransition === 'function') {
      root.dataset.previewTransition = kind;
      root.dataset.lightbox = scale > 1 ? 'zoomed' : 'fit';
      const trigger = kind === 'open' ? opener : closing ? triggers.get(index) : null;
      const source = trigger?.closest('.detail-cover') || trigger;
      if (source && inView(source)) source.classList.add('light-source');
      const effect = document.startViewTransition(apply);
      const cleanup = () => {
        if (transition !== handle) return;
        source?.classList.remove('light-source');
        delete root.dataset.previewTransition;
        delete root.dataset.lightbox;
        transition = null;
      };
      const handle = {
        finish() { effect.skipTransition(); void apply(); cleanup(); },
        abort() { pending = null; effect.skipTransition(); cleanup(); },
      };
      transition = handle;
      effect.ready.catch(() => {});
      effect.finished.then(cleanup, cleanup);
      return;
    }
    if (!box.animate) return void apply();
    if (!closing) void apply();
    const frames = [
      { opacity: 0, transform: reverse ? 'translateY(-24px)' : 'translateY(32px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ];
    const effect = (kind === 'open' || closing ? box : stage).animate(closing ? frames.reverse() : frames, entranceTiming);
    const handle = {
      finish() { effect.cancel(); transition = null; void apply(); },
      abort() { pending = null; effect.cancel(); transition = null; },
    };
    transition = handle;
    effect.onfinish = () => { if (transition === handle) finish(); };
  }

  function navigate(step: number) {
    finish();
    if (box.open) change(step > 0 ? 'next' : 'previous', () => display(index + step));
  }
  function close() {
    finish();
    if (!box.open) return;
    change('close', () => {
      box.close();
      opener?.focus({ preventScroll: true });
      scale = 1;
    });
  }
  function open(i: number, event: MouseEvent<HTMLElement>) {
    if (event.button || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
    event.preventDefault();
    finish();
    opener = event.currentTarget;
    change('open', () => display(i));
  }

  // Keep the point beneath the cursor or the midpoint of a pinch stationary.
  function zoomTo(value: number, point: Point = { x: 0, y: 0 }, previous = point) {
    finish();
    const next = Math.max(1, Math.min(4, value));
    x = point.x + (x - previous.x) * next / scale;
    y = point.y + (y - previous.y) * next / scale;
    scale = next;
    render();
  }
  function zoom(amount: 'in' | 'out' | 'reset') {
    zoomTo(amount === 'in' ? scale + .5 : amount === 'out' ? scale - .5 : 1);
  }
  function position(event: { clientX: number; clientY: number }): Point {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  }
  function wheel(event: WheelEvent) {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    zoomTo(scale * Math.exp(-event.deltaY * .002), position(event));
  }
  function pinch() {
    const [a, b] = [...pointers.values()] as [Point, Point];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  function pointerdown(event: PointerEvent) {
    if (event.button || pointers.size >= 2) return;
    finish();
    if (!box.open) return;
    stage.setPointerCapture(event.pointerId);
    const point = position(event);
    pointers.set(event.pointerId, point);
    gesture = pointers.size === 1 ? { start: point, swipe: scale === 1 } : null;
    stage.classList.add('dragging');
  }
  function pointermove(event: PointerEvent) {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const old = pointers.size === 2 ? pinch() : null;
    const point = position(event);
    pointers.set(event.pointerId, point);
    if (old) {
      const next = pinch();
      zoomTo(scale * next.distance / old.distance, next, old);
    } else if (scale > 1) {
      x += point.x - last.x;
      y += point.y - last.y;
      render();
    }
  }
  function release(event: PointerEvent) {
    if (!pointers.delete(event.pointerId) || pointers.size) return;
    stage.classList.remove('dragging');
    if (event.type !== 'pointerup' || !gesture) return;
    const point = position(event);
    const dx = point.x - gesture.start.x;
    const dy = point.y - gesture.start.y;
    if (gesture.swipe && Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      navigate(dx < 0 ? 1 : -1);
    } else if (Math.hypot(dx, dy) < 6) {
      zoomTo(scale > 1 ? 1 : 2, point);
    }
  }
  const releases = ['pointerup', 'pointercancel', 'lostpointercapture'] as const;
  stage.addEventListener('wheel', wheel, { passive: false });
  stage.addEventListener('pointerdown', pointerdown);
  stage.addEventListener('pointermove', pointermove);
  for (const type of releases) stage.addEventListener(type, release);
  reduced.addEventListener('change', finish);
  window.addEventListener('pagehide', finish);

  return {
    controls: { open, navigate, close, zoom } satisfies Controls,
    destroy() {
      transition?.abort();
      observer?.disconnect();
      window.removeEventListener('resize', fit);
      stage.removeEventListener('wheel', wheel);
      stage.removeEventListener('pointerdown', pointerdown);
      stage.removeEventListener('pointermove', pointermove);
      for (const type of releases) stage.removeEventListener(type, release);
      stage.classList.remove('dragging', 'zoomed');
      reduced.removeEventListener('change', finish);
      window.removeEventListener('pagehide', finish);
    },
  };
}

export function LightboxProvider({ item, children }: { item: WorkItem; children: ReactNode }): ReactNode {
  const box = useRef<HTMLDialogElement>(null);
  const controls = useRef<Controls | null>(null);
  const triggers = useRef(new Map<number, HTMLElement>());
  const [shown, setShown] = useState<number | null>(null);
  const total = item.screens.length + 1;

  useEffect(() => {
    if (!box.current?.showModal) return;
    const lightbox = setupLightbox(box.current, triggers.current, total, index => flushSync(() => setShown(index)));
    controls.current = lightbox.controls;
    return () => {
      controls.current = null;
      lightbox.destroy();
    };
  }, [total]);

  const screen = shown ? item.screens[shown - 1] : undefined;
  return (
    <LightboxContext value={{ item, controls, triggers }}>
      {children}
      <dialog ref={box} id="lightbox" aria-label={`${item.name} image gallery`}
        onCancel={event => {
          event.preventDefault();
          controls.current?.close();
        }}
        onKeyDown={event => {
          if (event.ctrlKey || event.metaKey || event.altKey) return;
          switch (event.key) {
            case 'ArrowLeft': controls.current?.navigate(-1); break;
            case 'ArrowRight': controls.current?.navigate(1); break;
            case '+': case '=': controls.current?.zoom('in'); break;
            case '-': controls.current?.zoom('out'); break;
            case '0': controls.current?.zoom('reset'); break;
            default: return;
          }
          event.preventDefault();
        }}>
        <div className="lightbar">
          <strong>{item.name}</strong>
          <span id="light-count">{shown !== null && `${shown + 1} / ${total}`}</span>
          <div className="zoom-tools">
            <button id="zoom-out" aria-label="Zoom out" onClick={() => controls.current?.zoom('out')}><Icon name="minus" /></button>
            <button id="zoom-reset" aria-label="Reset zoom" title="Reset zoom" onClick={() => controls.current?.zoom('reset')}>100%</button>
            <button id="zoom-in" aria-label="Zoom in" onClick={() => controls.current?.zoom('in')}><Icon name="plus" /></button>
          </div>
          <button ref={button => button?.setAttribute('autofocus', '')} id="light-close" aria-label="Close image gallery"
            onClick={() => controls.current?.close()}><Icon name="close" /></button>
        </div>
        <div className="light-stage">
          <div className="light-media">
            {shown === 0 && <Artwork key={0} cover={item.cover} eager />}
            {screen && <img key={shown} className={item.collection === 'concept' ? 'illustration' : 'screenshot'} src={screen.src} alt={screen.caption} />}
          </div>
        </div>
        <div className="lightnav">
          <button id="light-prev" aria-label="Previous image" onClick={() => controls.current?.navigate(-1)}><Icon name="arrow-left" /></button>
          <p id="light-caption" aria-live="polite" aria-atomic="true">{screen ? screen.caption : shown === 0 && item.deck}</p>
          <button id="light-next" aria-label="Next image" onClick={() => controls.current?.navigate(1)}><Icon name="arrow-right" /></button>
        </div>
      </dialog>
    </LightboxContext>
  );
}

/** Index 0 is the cover button; 1 onwards are the screen images, which link to the file without JavaScript. */
export function LightboxTrigger({ index }: { index: number }): ReactNode {
  const context = useContext(LightboxContext);
  const hydrated = useHydrated();
  if (!context) return null;
  const { item, controls, triggers } = context;
  const register = (element: HTMLElement | null) => {
    if (!element) return;
    triggers.current.set(index, element);
    return () => { triggers.current.delete(index); };
  };
  const open = (event: MouseEvent<HTMLElement>) => controls.current?.open(index, event);
  const haspopup = hydrated ? 'dialog' : undefined;

  if (index === 0) {
    return (
      <button ref={register} className="enlarge" aria-label={`Enlarge ${item.name} cover`} aria-haspopup={haspopup}
        hidden={!hydrated} onClick={open}><Icon name="expand" /></button>
    );
  }
  const screen = item.screens[index - 1];
  if (!screen) return null;
  const concept = item.collection === 'concept';
  return (
    <a ref={register} className={concept ? 'enlarge design' : 'enlarge'} href={screen.src}
      aria-label={`Enlarge image. ${screen.caption}`} aria-haspopup={haspopup} onClick={open}>
      <img className={concept ? 'illustration' : 'screenshot'} src={screen.src} alt={screen.caption}
        width={screen.width} height={screen.height} loading="lazy" />
      <Icon name="expand" />
    </a>
  );
}
