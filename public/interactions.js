(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function setupHeader() {
    const header = document.querySelector('header');
    const links = [...header.querySelectorAll('nav a[href^="#"],.primary[href^="#"]')];
    const sections = links.map(link => document.getElementById(link.hash.slice(1)));
    let height, active, frame, release;
    let pivot = scrollY;
    let jumping = false;

    function update() {
      frame = null;
      const max = Math.max(0, root.scrollHeight - innerHeight);
      const y = Math.max(0, Math.min(scrollY, max));
      const pinned = y <= height || jumping || reduced.matches ||
        header.querySelector('nav.open,:focus-visible');
      const line = Math.max(height + 12, innerHeight * .3);
      let current = null;
      sections.forEach((section, index) => {
        if (section.getBoundingClientRect().top <= line || (max && y >= max - 1)) current = links[index];
      });

      // Accumulate small scrolls but ignore jitter and overscroll at the ends.
      if (pinned || Math.abs(y - pivot) >= 10) {
        header.classList.toggle('tucked', !pinned && y > pivot);
        pivot = y;
      }
      header.classList.toggle('raised', y > 0);
      if (active !== current) {
        active?.removeAttribute('aria-current');
        current?.setAttribute('aria-current', 'location');
        active = current;
      }
    }
    function queue() {
      frame ??= requestAnimationFrame(update);
    }
    function measure() {
      height = header.offsetHeight;
      root.style.setProperty('--header-height', height + 'px');
      queue();
    }
    function onScroll() {
      if (jumping) {
        clearTimeout(release);
        release = setTimeout(() => { jumping = false; }, 150);
      }
      queue();
    }
    // Keep the navigation visible throughout a smooth anchor jump.
    document.addEventListener('click', event => {
      if (!event.target.closest('a[href^="#"]') || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      jumping = true;
      onScroll();
    });
    for (const type of ['wheel','touchstart','keydown']) {
      window.addEventListener(type, () => { jumping = false; }, {passive:true});
    }
    header.addEventListener('focusin', () => header.classList.remove('tucked'));
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', () => {
      pivot = scrollY;
      header.classList.remove('tucked');
      measure();
    });
    reduced.addEventListener('change', queue);
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(measure);
      observer.observe(header);
      observer.observe(document.querySelector('main'));
    }
    measure();
  }

  function setupCounters() {
    const numbers = document.querySelectorAll('[data-count]');
    if (!numbers.length || reduced.matches || !window.IntersectionObserver) return;
    const pending = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const {target, intersectionRatio} of entries) {
        if (intersectionRatio < .5 || !pending.has(target)) continue;
        observer.unobserve(target);
        const end = pending.get(target);
        const decimals = Number(target.dataset.count);
        const scale = 10 ** decimals;
        let start;
        function tick(time) {
          if (!pending.has(target)) return;
          start ??= time;
          const t = Math.min(1, (time - start) / 1100);
          if (t === 1) {
            target.textContent = end;
            pending.delete(target);
            return;
          }
          const value = Math.floor(Number(end) * scale * t * (2 - t)) / scale;
          const text = value.toFixed(decimals);
          if (target.textContent !== text) target.textContent = text;
          requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
    }, {threshold:.5});
    for (const number of numbers) {
      const end = number.textContent;
      // Assistive technology always gets the final result.
      const result = number.closest('dd');
      result.setAttribute('aria-label', result.textContent);
      pending.set(number, end);
      number.textContent = end.includes('.') ? '0.0' : '0';
      observer.observe(number);
    }
    function finish() {
      observer.disconnect();
      for (const [target, end] of pending) target.textContent = end;
      pending.clear();
    }
    reduced.addEventListener('change', finish, {once:true});
    window.addEventListener('pagehide', finish, {once:true});
  }

  function setupButtons() {
    const buttons = [...document.querySelectorAll('.button.primary')];
    const mouse = matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const moving = new Set();
    let frame, x, y;

    function reset() {
      if (frame != null) cancelAnimationFrame(frame);
      frame = null;
      for (const button of moving) button.style.removeProperty('translate');
      moving.clear();
    }
    function update() {
      frame = null;
      const dialog = document.querySelector('dialog[open]');
      const offsets = new Map();
      for (const button of buttons) {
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
    window.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || event.buttons || !mouse.matches || reduced.matches) return;
      x = event.clientX;
      y = event.clientY;
      frame ??= requestAnimationFrame(update);
    }, {passive:true});
    root.addEventListener('pointerleave', reset);
    window.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse') reset();
    });
    for (const type of ['blur','keydown','resize','scroll','pagehide']) {
      window.addEventListener(type, reset, {capture:true, passive:true});
    }
    mouse.addEventListener('change', reset);
    reduced.addEventListener('change', reset);
  }

  setupHeader();
  setupCounters();
  setupButtons();
})();
