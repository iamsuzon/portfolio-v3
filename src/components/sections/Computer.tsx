'use client';

/* eslint-disable @next/next/no-img-element -- the original artwork is served as it is */
import { useEffect, useRef, useState } from 'react';
import { reducedMotionQuery } from '@/hooks/dom';
import { monitorSignal } from './monitor-signal';

// Keep the power-up sequence to one appearance per document, including Back navigation.
let poweredUp = false;

function play(video: HTMLVideoElement) {
  // The screen can still be activated when the browser blocks automatic playback.
  void video.play().catch(() => {});
}

export function Computer() {
  const ref = useRef<HTMLVideoElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  const manualPause = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const video = ref.current!;
    const canvas = screen.current!;
    const reduced = reducedMotionQuery();
    let inView = !window.IntersectionObserver;
    let timer: number | undefined;
    let stopSignal: (() => void) | undefined;

    function clearSignal() {
      clearTimeout(timer);
      stopSignal?.();
      stopSignal = undefined;
      canvas.hidden = true;
    }

    function scheduleTracking() {
      clearSignal();
      if (video.paused || reduced.matches || !inView || document.hidden) return;
      timer = window.setTimeout(() => {
        if (video.paused || reduced.matches || !inView || document.hidden) return;
        stopSignal = monitorSignal(canvas, video, false, scheduleTracking);
      }, 9000 + Math.random() * 9000);
    }

    function sync() {
      if (document.hidden || !inView || reduced.matches || video.error) {
        clearSignal();
        video.pause();
        return;
      }
      if (manualPause.current || !video.paused || stopSignal) return;
      if (poweredUp) return play(video);
      poweredUp = true;
      stopSignal = monitorSignal(canvas, video, true, () => {
        stopSignal = undefined;
        play(video);
      });
    }
    video.addEventListener('playing', scheduleTracking);
    video.addEventListener('pause', clearSignal);
    video.addEventListener('error', clearSignal);
    const observer = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      inView = !!entry?.isIntersecting;
      sync();
    });
    observer?.observe(video);
    if (!observer) sync();
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', sync);
    return () => {
      clearSignal();
      video.removeEventListener('playing', scheduleTracking);
      video.removeEventListener('pause', clearSignal);
      video.removeEventListener('error', clearSignal);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', sync);
      video.pause();
    };
  }, []);

  function togglePlayback() {
    const video = ref.current!;
    manualPause.current = !video.paused;
    if (video.paused) play(video);
    else video.pause();
  }

  return (
    <div className="computer">
      <img src="/assets/computer.webp" width="1254" height="1254" fetchPriority="high" alt="A translucent cobalt-blue computer" />
      <svg className="symbols" aria-hidden="true" focusable="false">
        <defs>
          {/* The curved glass in the original artwork, normalized to the screen box. */}
          <clipPath id="monitor-glass" clipPathUnits="objectBoundingBox">
            <path d="M.055 .117Q.074 .02 .162 .027Q.506 .007 .902 .068Q.975 .077 .975 .162L.955 .867Q.949 .962 .889 .971Q.506 1.014 .102 .923Q.025 .912 .025 .806Q.006 .448 .055 .117Z" />
          </clipPath>
        </defs>
      </svg>
      <div className="monitor">
        <video ref={ref} src="/assets/pitch.webm" poster="/assets/pitch-poster.webp"
          aria-label="Suzon’s video introduction" muted playsInline loop preload="auto"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setUnavailable(true)} />
        <canvas ref={screen} width="352" height="296" aria-hidden="true" />
        {!unavailable && <button type="button" onClick={togglePlayback}
          aria-label={playing ? 'Pause introduction' : 'Play introduction'} />}
      </div>
    </div>
  );
}
