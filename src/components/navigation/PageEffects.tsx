'use client';

// Magnetic buttons and scroll reveals, set up again for every page.
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { reducedMotionQuery } from '@/hooks/dom';
import { smoothScroll } from '@/hooks/smooth-scroll';

function magnetButtons() {
  const root = document.documentElement;
  const reduced = reducedMotionQuery();
  const mouse = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const moving = new Set<HTMLElement>();
  let frame: number | null = null;
  let x = 0;
  let y = 0;

  function reset() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    for (const button of moving) button.style.removeProperty('translate');
    moving.clear();
  }
  function update() {
    frame = null;
    const dialog = document.querySelector('dialog[open]');
    const offsets = new Map<HTMLElement, string>();
    for (const button of document.querySelectorAll<HTMLElement>('.button.primary')) {
      if (dialog && !dialog.contains(button)) continue;
      const rect = button.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight) continue;
      const dx = x - rect.left - rect.width / 2;
      const dy = y - rect.top - rect.height / 2;
      const distance = Math.hypot(Math.max(0, Math.abs(dx) - rect.width / 2),
                                  Math.max(0, Math.abs(dy) - rect.height / 2));
      if (distance >= 60) continue;
      const pull = 6 * (1 - distance / 60) ** 2 / Math.max(60, Math.hypot(dx, dy));
      offsets.set(button, (dx * pull).toFixed(2) + 'px ' + (dy * pull).toFixed(2) + 'px');
    }
    for (const button of moving) {
      if (offsets.has(button)) continue;
      button.style.removeProperty('translate');
      moving.delete(button);
    }
    for (const [button, offset] of offsets) {
      button.style.translate = offset;
      moving.add(button);
    }
  }
  function pointermove(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || event.buttons || !mouse.matches || reduced.matches) return;
    x = event.clientX;
    y = event.clientY;
    frame ??= requestAnimationFrame(update);
  }
  function pointerdown(event: PointerEvent) {
    if (event.pointerType !== 'mouse') reset();
  }
  const resets = ['blur', 'keydown', 'resize', 'scroll', 'pagehide'];
  window.addEventListener('pointermove', pointermove, { passive: true });
  root.addEventListener('pointerleave', reset);
  window.addEventListener('pointerdown', pointerdown);
  for (const type of resets) window.addEventListener(type, reset, { capture: true, passive: true });
  mouse.addEventListener('change', reset);
  reduced.addEventListener('change', reset);
  return () => {
    reset();
    window.removeEventListener('pointermove', pointermove);
    root.removeEventListener('pointerleave', reset);
    window.removeEventListener('pointerdown', pointerdown);
    for (const type of resets) window.removeEventListener(type, reset, { capture: true });
    mouse.removeEventListener('change', reset);
    reduced.removeEventListener('change', reset);
  };
}

// Leave content visible by default, including the initial viewport and restored pages.
function revealSections() {
  const reduced = reducedMotionQuery();
  if (reduced.matches || !window.IntersectionObserver || !Element.prototype.animate) return () => {};
  const waiting = new WeakSet<Element>();
  const running = new Map<Element, Animation>();

  function reveal(target: Element, transform: string, delay: number, duration = 520) {
    const animation = target.animate([
      { opacity: 0, transform },
      { opacity: 1, transform: 'none' },
    ], { duration, delay, easing: 'cubic-bezier(.22,.75,.2,1)', fill: 'backwards' });
    running.set(target, animation);
    animation.onfinish = () => running.delete(target);
  }

  const observer = new IntersectionObserver(entries => {
    const groups = new Map<Element | null, number>();
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting) {
        if (boundingClientRect.top >= innerHeight) waiting.add(target);
        continue;
      }
      observer.unobserve(target);
      if (!waiting.has(target) || reduced.matches || target.matches(':focus-within') ||
          target.closest('.filtering') || document.querySelector('dialog[open]')) continue;
      const group = target.parentElement;
      const index = groups.get(group) || 0;
      groups.set(group, index + 1);
      if (target.matches('.timeline > li')) {
        const delay = Math.min(index, 3) * 100;
        const mark = target.querySelector('.company-mark');
        const details = target.querySelector('.timeline-details');
        const line = target.querySelector('.timeline-line');
        if (mark) reveal(mark, 'scale(.86)', delay, 400);
        if (details) reveal(details, 'translateY(14px)', delay + 45);
        if (line) reveal(line, 'scaleY(0)', delay + 90, 580);
      } else {
        reveal(target, 'translateY(22px)', Math.min(index, 3) * 55);
      }
    }
  }, { rootMargin: '0px 0px 20px 0px' });

  function observe() {
    const targets = document.querySelectorAll(`
      .impact > div, .section-head, .projects > article, #gallery-grid > .piece, .view-all,
      .services h2, .offerings > div, .about > figure, .about > div > *,
      .experience-intro > *, .timeline > li,
      .faq > h2, .faq details, .contact-grid > div > *, .contact-grid > form,
      .story > h2, .story > div > *, .screens > h2, .screens figure, .more-work, body > footer
    `);
    for (const target of targets) observer.observe(target);
  }
  if (document.readyState === 'complete') observe();
  else window.addEventListener('load', observe, { once: true });

  // A visitor can focus a card or change a filter before the entrance finishes.
  function settle(scope: Node) {
    for (const [target, animation] of running) {
      if (!scope.contains(target)) continue;
      animation.cancel();
      running.delete(target);
    }
  }
  function settleSection(event: Event) {
    if (!running.size) return;
    const section = (event.target as Element).closest?.('section, footer');
    if (section) settle(section);
  }
  // Not pointerdown: snapping a button into place mid-press can move it from under the pointer and lose the click.
  const interactions = ['focusin', 'change', 'click'];
  const settleAll = () => settle(document);
  const motionChange = () => {
    if (!reduced.matches) return;
    observer.disconnect();
    settleAll();
  };
  for (const type of interactions) document.addEventListener(type, settleSection, true);
  window.addEventListener('pagehide', settleAll);
  reduced.addEventListener('change', motionChange);
  return () => {
    observer.disconnect();
    settleAll();
    window.removeEventListener('load', observe);
    for (const type of interactions) document.removeEventListener(type, settleSection, true);
    window.removeEventListener('pagehide', settleAll);
    reduced.removeEventListener('change', motionChange);
  };
}

export function PageEffects(): ReactNode {
  const pathname = usePathname();
  useEffect(() => {
    const stopScroll = smoothScroll();
    const stopButtons = magnetButtons();
    const stopReveals = revealSections();
    return () => {
      stopScroll();
      stopButtons();
      stopReveals();
    };
  }, [pathname]);
  return null;
}
