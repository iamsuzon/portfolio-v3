'use client';

import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { reducedMotionQuery } from '@/hooks/dom';

const RetroContext = createContext({ enabled: false, switching: false, toggle: () => {} });
export const useRetroMode = () => useContext(RetroContext);

// Keep the selection across public client navigations, but start each new document normally.
export function RetroMode({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const [switching, setSwitching] = useState(false);
  const screen = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-retro', enabled);
    return () => document.documentElement.removeAttribute('data-retro');
  }, [enabled]);

  function toggle() {
    if (switching) return;
    if (reducedMotionQuery().matches) setEnabled(value => !value);
    else setSwitching(true);
  }

  useEffect(() => {
    if (!switching) return;
    const canvas = screen.current!;
    const reduced = reducedMotionQuery();
    const ctx = canvas.getContext('2d', { alpha: false });
    const snow = ctx?.createImageData(canvas.width, canvas.height);
    const start = performance.now();
    let frame = 0;
    let last = -Infinity;
    let changed = false;

    function draw(now: number) {
      const elapsed = reduced.matches ? 1400 : now - start;
      // Change underneath opaque static, then let the new picture come into focus.
      if (!changed && elapsed >= 1100) {
        changed = true;
        setEnabled(value => !value);
      }
      if (elapsed >= 1400) {
        setSwitching(false);
        return;
      }
      frame = requestAnimationFrame(draw);
      if (now - last < 1000 / 30) return;
      last = now;
      canvas.style.opacity = String(Math.min(1, elapsed / 95, (1400 - elapsed) / 240));
      if (ctx && snow) {
        drawTracking(snow, elapsed);
        ctx.putImageData(snow, 0, 0);
      }
    }
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [switching]);

  return (
    <RetroContext value={{ enabled, switching, toggle }}>
      {children}
      {switching && <canvas className="tv-static" ref={screen} width="480" height="300" aria-hidden="true" />}
    </RetroContext>
  );
}

// Low-resolution TV snow with two rolling tracking bands and broken colour bars.
const bars = [[190,190,190], [200,190,25], [10,180,185], [42,175,35], [176,35,175], [187,30,32], [30,40,170]] as const;

function drawTracking({ width, height, data }: ImageData, elapsed: number) {
  const roll = Math.floor(elapsed * .32);
  for (let y = 0; y < height; y++) {
    const line = (y + height - roll % height) % height;
    const tracking = line < 3 || (line > 150 && line < 157);
    const color = line > 12 && line < 86;
    const shift = Math.floor(17 * Math.sin(line / 7) + Math.random() * (line < 32 ? 85 : 7));
    const gain = (y % 3 === 0 ? .6 : 1) * (.65 + Math.random() * .35);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const noise = Math.random() * 205 + (tracking ? 82 : 14);
      const bar = bars[Math.floor(((x + width + shift) % width) * bars.length / width)]!;
      data[i] = gain * (color ? noise * .4 + bar[0] * .65 : noise);
      data[i + 1] = gain * (color ? noise * .4 + bar[1] * .65 : noise + 6);
      data[i + 2] = gain * (color ? noise * .4 + bar[2] * .65 : noise + 16);
      data[i + 3] = 255;
    }
  }
}
