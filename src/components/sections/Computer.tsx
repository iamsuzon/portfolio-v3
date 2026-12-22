'use client';

/* eslint-disable @next/next/no-img-element -- the original artwork is served as it is */
import { type ReactNode, useEffect, useRef } from 'react';
import { reducedMotionQuery } from '@/hooks/dom';

export function Computer(): ReactNode {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const face = ref.current;
    const gaze = face?.querySelector<SVGGElement>('.gaze');
    const mouth = face?.querySelector<SVGGElement>('.mouth');
    if (!face || !gaze || !mouth) return;
    const reducedMotion = reducedMotionQuery();
    let pointer: { x: number; y: number } | null = null;
    let frame: number | null = null;

    function follow() {
      frame = null;
      const box = face!.getBoundingClientRect();
      if (!pointer || !box.width || box.bottom <= 0 || box.top >= innerHeight) return;

      // Measure from the midpoint of the eyes in the original artwork.
      const dx = (pointer.x - box.left) * 1254 / box.width - 528;
      const dy = (pointer.y - box.top) * 1254 / box.height - 379;
      const distance = Math.hypot(dx, dy, 190);
      const x = 42 * dx / distance;
      const y = 24 * dy / distance;
      gaze!.style.transform = `translate(${x}px, ${y}px)`;
      mouth!.style.transform = `translate(${x * .42}px, ${y * .42}px)`;
      face!.classList.add('tracking');
    }
    function schedule() {
      if (pointer && !frame) frame = requestAnimationFrame(follow);
    }
    function reset() {
      if (frame) cancelAnimationFrame(frame);
      pointer = frame = null;
      face!.classList.remove('tracking');
      gaze!.style.transform = mouth!.style.transform = '';
    }
    function pointermove(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    }
    const root = document.documentElement;
    window.addEventListener('pointermove', pointermove);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    root.addEventListener('pointerleave', reset);
    window.addEventListener('blur', reset);
    reducedMotion.addEventListener('change', reset);
    return () => {
      reset();
      window.removeEventListener('pointermove', pointermove);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      root.removeEventListener('pointerleave', reset);
      window.removeEventListener('blur', reset);
      reducedMotion.removeEventListener('change', reset);
    };
  }, []);

  return (
    <div className="computer">
      <img src="/assets/computer.webp" width="1254" height="1254" fetchPriority="high" alt="A translucent cobalt-blue computer with a pixel smile" />
      <svg ref={ref} className="face" viewBox="0 0 1254 1254" aria-hidden="true">
        <defs>
          <linearGradient id="screen-glass" x2="95%" y2="55%">
            <stop stopColor="#373943" />
            <stop offset=".46" stopColor="#22252b" />
            <stop offset="1" stopColor="#191a1f" />
          </linearGradient>
          <filter id="soft-edge" colorInterpolationFilters="sRGB" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
        </defs>
        <rect x="407" y="309" width="242" height="226" rx="42" fill="url(#screen-glass)" filter="url(#soft-edge)" />
        <g transform="translate(528 379) rotate(2.4)">
          <g className="gaze">
            <path className="eyes" d="M-78 -28h20v56h-20z M58 -28h20v56h-20z" />
          </g>
          <g className="mouth">
            <path className="smile" d="M-78 64h20v18h-20z M-58 82h22v18h-22z M-36 100h72v18h-72z M36 82h22v18h-22z M58 64h20v18h-20z" />
            <path className="grin" fillRule="evenodd" d="M-96 60h192v20h-20v20h-20v20h-20v18h-72v-18h-20v-20h-20V80h-20z M-56 79v20h20v20h72V99h20V79z" />
          </g>
        </g>
        <path className="glass" fillOpacity="0" d="M290 233Q300 190 347 193Q529 184 739 211Q778 215 778 253L767 566Q764 608 732 612Q529 631 315 591Q274 586 274 539Q264 380 290 233Z" />
      </svg>
    </div>
  );
}
