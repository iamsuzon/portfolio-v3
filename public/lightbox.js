(() => {
  const box = document.getElementById('lightbox');
  if (!box?.showModal) return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const find = selector => box.querySelector(selector);
  const stage = find('.light-stage');
  const media = find('.light-media');
  const triggers = [...document.querySelectorAll('.detail .enlarge')];
  const sources = triggers.map(trigger => trigger.querySelector('img') || trigger.previousElementSibling);
  const pointers = new Map();
  let index = 0, opener, transition, gesture;
  let scale = 1, x = 0, y = 0;
  const clamp = (n, limit) => Math.min(limit, Math.max(-limit, n));

  function render() {
    x = clamp(x, Math.max(0, (media.offsetWidth * scale - stage.clientWidth) / 2));
    y = clamp(y, Math.max(0, (media.offsetHeight * scale - stage.clientHeight) / 2));
    media.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    stage.classList.toggle('zoomed', scale > 1);
    find('#zoom-reset').textContent = Math.round(scale * 100) + '%';
    find('#zoom-out').disabled = scale <= 1;
    find('#zoom-in').disabled = scale >= 4;
  }

  // Fit both portrait device screenshots and the wide, composed cover in the available space.
  function fit() {
    const image = media.firstElementChild;
    if (!box.open || !image) return;
    const ratio = image.matches('img') ? image.naturalWidth / image.naturalHeight :
      image.matches('.mockup') ? 1.5 : 1.43;
    if (!ratio) return;
    const width = Math.min(stage.clientWidth, stage.clientHeight * ratio);
    media.style.width = width + 'px';
    media.style.height = width / ratio + 'px';
    render();
  }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage);
  else window.addEventListener('resize', fit);

  function display(i) {
    index = (i + triggers.length) % triggers.length;
    const image = sources[index].cloneNode(true);
    const caption = image.alt || document.querySelector('.detail-hero .deck').textContent;
    image.removeAttribute('loading');
    image.addEventListener('load', fit, {once:true});
    media.replaceChildren(image);
    find('#light-count').textContent = (index + 1) + ' / ' + triggers.length;
    find('#light-caption').textContent = caption;
    scale = 1;
    x = y = 0;
    if (!box.open) box.showModal();
    fit();
    render();
    // Never carry a zoom animation into the next image's snapshot.
    media.getAnimations?.().forEach(animation => animation.cancel());
    return image.decode?.().catch(() => {});
  }

  function finish() {
    transition?.finish();
  }

  function change(kind, update) {
    pointers.clear();
    gesture = null;
    stage.classList.remove('dragging');
    if (reduced.matches) return update();
    const closing = kind === 'close';
    const reverse = closing || kind === 'previous';
    // A new input may arrive before the old snapshot has been taken.
    function apply() {
      const action = update;
      update = null;
      return action?.();
    }
    if (document.startViewTransition) {
      root.dataset.previewTransition = kind;
      root.dataset.lightbox = scale > 1 ? 'zoomed' : 'fit';
      const trigger = kind === 'open' ? opener : closing ? triggers[index] : null;
      const source = trigger?.closest('.detail-cover') || trigger;
      if (source) {
        const rect = source.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < innerHeight) source.classList.add('light-source');
      }
      const effect = document.startViewTransition(apply);
      const cleanup = () => {
        if (transition?.effect !== effect) return;
        source?.classList.remove('light-source');
        delete root.dataset.previewTransition;
        delete root.dataset.lightbox;
        transition = null;
      };
      transition = {effect, finish() { effect.skipTransition(); apply(); cleanup(); }};
      effect.finished.then(cleanup, cleanup);
      return;
    }
    if (!box.animate) return apply();
    if (!closing) apply();
    const frames = [
      {opacity:0, transform:reverse ? 'translateY(-24px)' : 'translateY(32px)'},
      {opacity:1, transform:'translateY(0)'}
    ];
    const effect = (kind === 'open' || closing ? box : stage).animate(
      closing ? frames.reverse() : frames, {duration:340, easing:'cubic-bezier(.2,.75,.22,1)'});
    transition = {effect, finish() { effect.cancel(); transition = null; apply(); }};
    effect.onfinish = () => { if (transition?.effect === effect) finish(); };
  }

  function navigate(step) {
    finish();
    if (box.open) change(step > 0 ? 'next' : 'previous', () => display(index + step));
  }
  function close() {
    finish();
    if (!box.open) return;
    change('close', () => {
      box.close();
      opener.focus({preventScroll:true});
      scale = 1;
    });
  }
  triggers.forEach((trigger, i) => {
    trigger.hidden = false;
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
      event.preventDefault();
      finish();
      opener = trigger;
      change('open', () => display(i));
    });
  });
  find('#light-next').onclick = () => navigate(1);
  find('#light-prev').onclick = () => navigate(-1);
  find('#light-close').onclick = close;
  box.addEventListener('cancel', event => { event.preventDefault(); close(); });
  reduced.addEventListener('change', finish);
  window.addEventListener('pagehide', finish);

  // Keep the point beneath the cursor or the midpoint of a pinch stationary.
  function zoom(value, point = {x:0,y:0}, previous = point) {
    finish();
    const next = Math.max(1, Math.min(4, value));
    x = point.x + (x - previous.x) * next / scale;
    y = point.y + (y - previous.y) * next / scale;
    scale = next;
    render();
  }
  find('#zoom-in').onclick = () => zoom(scale + .5);
  find('#zoom-out').onclick = () => zoom(scale - .5);
  find('#zoom-reset').onclick = () => zoom(1);
  box.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    switch (event.key) {
      case 'ArrowLeft': navigate(-1); break;
      case 'ArrowRight': navigate(1); break;
      case '+': case '=': zoom(scale + .5); break;
      case '-': zoom(scale - .5); break;
      case '0': zoom(1); break;
      default: return;
    }
    event.preventDefault();
  });
  function position(event) {
    const rect = stage.getBoundingClientRect();
    return {x:event.clientX - rect.left - rect.width / 2, y:event.clientY - rect.top - rect.height / 2};
  }
  stage.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    zoom(scale * Math.exp(-event.deltaY * .002), position(event));
  }, {passive:false});

  function pinch() {
    const [a,b] = pointers.values();
    return {x:(a.x + b.x)/2, y:(a.y + b.y)/2, distance:Math.max(1, Math.hypot(a.x-b.x,a.y-b.y))};
  }
  stage.addEventListener('pointerdown', event => {
    if (event.button || pointers.size >= 2) return;
    finish();
    if (!box.open) return;
    stage.setPointerCapture(event.pointerId);
    const point = position(event);
    pointers.set(event.pointerId, point);
    gesture = pointers.size === 1 ? {start:point, swipe:scale === 1} : null;
    stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const old = pointers.size === 2 && pinch();
    const point = position(event);
    pointers.set(event.pointerId, point);
    if (old) {
      const next = pinch();
      zoom(scale * next.distance / old.distance, next, old);
    } else if (scale > 1) {
      x += point.x - last.x;
      y += point.y - last.y;
      render();
    }
  });
  function release(event) {
    if (!pointers.delete(event.pointerId) || pointers.size) return;
    stage.classList.remove('dragging');
    if (event.type !== 'pointerup' || !gesture) return;
    const point = position(event);
    const dx = point.x - gesture.start.x, dy = point.y - gesture.start.y;
    if (gesture.swipe && Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      navigate(dx < 0 ? 1 : -1);
    } else if (Math.hypot(dx,dy) < 6) {
      zoom(scale > 1 ? 1 : 2, point);
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type, release);
})();
