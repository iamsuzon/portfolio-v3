'use client';

import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { reducedMotionQuery } from '@/hooks/dom';

// The server renders the final numbers; the count-up only starts in the browser.
export function Impact(): ReactNode {
  const ref = useRef<HTMLDListElement>(null);

  useLayoutEffect(() => {
    const reduced = reducedMotionQuery();
    const numbers = ref.current?.querySelectorAll<HTMLElement>('[data-count]');
    if (!numbers?.length || reduced.matches || !window.IntersectionObserver) return;
    const pending = new Map<Element, string>();
    const frames = new Set<number>();
    const labelled: Element[] = [];
    // Change React's own text node instead of replacing it.
    const write = (target: Element, text: string) => {
      const node = target.firstChild;
      if (node && node.nodeValue !== text) node.nodeValue = text;
    };
    const request = (tick: FrameRequestCallback) => {
      const frame = requestAnimationFrame(time => {
        frames.delete(frame);
        tick(time);
      });
      frames.add(frame);
    };
    const observer = new IntersectionObserver(entries => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio < .5 || !pending.has(target)) continue;
        observer.unobserve(target);
        const end = pending.get(target)!;
        const decimals = Number((target as HTMLElement).dataset.count);
        const scale = 10 ** decimals;
        let start: number | undefined;
        const tick = (time: number) => {
          if (!pending.has(target)) return;
          start ??= time;
          const t = Math.min(1, (time - start) / 1100);
          if (t === 1) {
            write(target, end);
            pending.delete(target);
            return;
          }
          const value = Math.floor(Number(end) * scale * t * (2 - t)) / scale;
          write(target, value.toFixed(decimals));
          request(tick);
        };
        request(tick);
      }
    }, { threshold: .5 });
    for (const number of numbers) {
      const end = number.textContent ?? '';
      // Assistive technology always gets the final result.
      const result = number.closest('dd')!;
      result.setAttribute('aria-label', result.textContent ?? '');
      labelled.push(result);
      pending.set(number, end);
      write(number, end.includes('.') ? '0.0' : '0');
      observer.observe(number);
    }
    function finish() {
      observer.disconnect();
      for (const [target, end] of pending) write(target, end);
      pending.clear();
    }
    reduced.addEventListener('change', finish, { once: true });
    window.addEventListener('pagehide', finish, { once: true });
    return () => {
      finish();
      for (const frame of frames) cancelAnimationFrame(frame);
      for (const result of labelled) result.removeAttribute('aria-label');
      reduced.removeEventListener('change', finish);
      window.removeEventListener('pagehide', finish);
    };
  }, []);

  return (
    <dl ref={ref} className="wrap impact" aria-label="Product results">
      <div><dt>Live Matjar stores</dt><dd><span data-count="0">128</span><span>+</span></dd></div>
      <div><dt>Processed through Matjar</dt><dd><small>AED</small> <span data-count="1">2.4</span>M<span>+</span></dd></div>
      <div><dt>Customers across products</dt><dd><span data-count="1">10</span>K<span>+</span></dd></div>
      <div><dt>Product team growth</dt><dd>3 <small>to</small> 8</dd></div>
    </dl>
  );
}
