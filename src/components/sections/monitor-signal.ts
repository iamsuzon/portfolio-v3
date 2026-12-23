// Render only during short signal disturbances. The video keeps its own playback clock.
export function monitorSignal(canvas: HTMLCanvasElement, video: HTMLVideoElement, startup: boolean, done: () => void) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.hidden = true;
    done();
    return () => {};
  }
  const { width, height } = canvas;
  const snow = ctx.createImageData(width, height);
  const source = document.createElement('canvas');
  source.width = width;
  source.height = height;
  const buffer = source.getContext('2d');
  const duration = startup ? 960 : 200 + Math.random() * 120;
  const start = performance.now();
  let frame = 0;
  let last = -Infinity;
  canvas.hidden = false;
  canvas.dataset.signal = startup ? 'startup' : 'tracking';

  function stop() {
    cancelAnimationFrame(frame);
    canvas.hidden = true;
    delete canvas.dataset.signal;
    canvas.style.removeProperty('opacity');
  }

  const draw = (now: number) => {
    const progress = Math.max(0, (now - start) / duration);
    if (progress >= 1) {
      stop();
      done();
      return;
    }
    frame = requestAnimationFrame(draw);
    if (now - last < 1000 / 30) return;
    last = now;

    // A narrow band of light expands into monochrome snow on power-up.
    const opening = startup ? Math.min(1, progress / .19) : 1;
    const roll = (progress * 1.25 - .1) * height;
    for (let y = 0; y < height; y++) {
      const light = Math.abs(y - height / 2) < 2 && opening < .6;
      const outside = Math.abs(y - height / 2) > height * opening * opening / 2;
      const row = (y % 3 === 0 ? .66 : 1) * (.8 + Math.random() * .2);
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const value = light ? 195 : outside ? 12 : (20 + Math.random() * 200) * row;
        snow.data[i] = value;
        snow.data[i + 1] = value + 5;
        snow.data[i + 2] = value + 14;
        snow.data[i + 3] = 255;
      }
    }
    ctx.putImageData(snow, 0, 0);

    // Match the centered cover crop, slipping a few horizontal strips out of sync.
    const lock = startup ? Math.max(0, Math.min(1, (progress - .32) / .55)) : .92;
    if (buffer && lock > 0 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
      const scale = Math.min(video.videoWidth / width, video.videoHeight / height);
      const left = (video.videoWidth - width * scale) / 2;
      const top = (video.videoHeight - height * scale) / 2;
      buffer.drawImage(video, left, top, width * scale, height * scale, 0, 0, width, height);
      for (let y = 0; y < height; y += 4) {
        const band = Math.max(0, 1 - Math.abs(y - roll) / 32);
        const slip = band * (14 + Math.random() * 20) + (Math.random() < .06 ? Math.random() * 20 : 0);
        ctx.globalAlpha = lock * (1 - band * .7);
        ctx.drawImage(source, 0, y, width, 4, -slip, y, width, 4);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#09102730';
      for (let y = 0; y < height; y += 3) ctx.fillRect(0, y, width, 1);
      ctx.fillStyle = '#d2faff88';
      ctx.fillRect(0, roll, width, 2);
    }
    canvas.style.opacity = String(Math.min(1, (1 - progress) * 4));
  };
  draw(start);
  return stop;
}
