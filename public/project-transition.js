(() => {
  const project = document.querySelector('[data-project]');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const plainClick = e => !e.defaultPrevented && !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

  // Leave content visible by default, including the initial viewport and restored pages.
  function observeSections() {
    if (reduced.matches || !window.IntersectionObserver || !Element.prototype.animate) return;
    const waiting = new WeakSet();
    const running = new Map();
    const observer = new IntersectionObserver(entries => {
      const groups = new Map();
      for (const {target, isIntersecting, boundingClientRect} of entries) {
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
        const animation = target.animate([
          {opacity:0, transform:'translateY(22px)'},
          {opacity:1, transform:'translateY(0)'}
        ], {
          duration:520, delay:Math.min(index, 3) * 55,
          easing:'cubic-bezier(.22,.75,.2,1)', fill:'backwards'
        });
        running.set(target, animation);
        animation.onfinish = () => running.delete(target);
      }
    }, {rootMargin:'0px 0px 20px 0px'});

    const targets = document.querySelectorAll(`
      .impact > div, .section-head, .projects > article, #gallery-grid > .piece, .view-all,
      .services h2, .offerings > div, .about > figure, .about > div > *,
      .faq > h2, .faq details, .contact-grid > div > *, .contact-grid > form,
      .story > h2, .story > div > *, .screens > h2, .screens figure, .more-work, body > footer
    `);
    for (const target of targets) observer.observe(target);

    // A visitor can focus a card or change a filter before the entrance finishes.
    function settle(scope) {
      for (const [target, animation] of running) {
        if (!scope.contains(target)) continue;
        animation.cancel();
        running.delete(target);
      }
    }
    function settleSection(event) {
      if (!running.size) return;
      const section = event.target.closest?.('section, footer');
      if (section) settle(section);
    }
    for (const type of ['focusin','pointerdown','change','click']) {
      document.addEventListener(type, settleSection, true);
    }
    window.addEventListener('pagehide', () => settle(document));
    reduced.addEventListener('change', () => {
      if (reduced.matches) {
        observer.disconnect();
        settle(document);
      }
    });
  }
  window.addEventListener('pageshow', observeSections, {once:true});

  if (project) {
    // Only change the collection link for an actual visit from a preview in this tab.
    let fromPreview = history.state?.fromPreview;
    try {
      const destination = sessionStorage.getItem('previewDestination');
      sessionStorage.removeItem('previewDestination');
      if (destination === project.dataset.project && history.length > 1) fromPreview = true;
    } catch {
      if (document.referrer && history.length > 1) {
        const source = new URL(document.referrer);
        fromPreview ||= source.origin === location.origin && /^\/(?:index|work)?(?:\.html)?\/?$/.test(source.pathname);
      }
    }
    if (fromPreview) {
      history.replaceState({...history.state, fromPreview:true}, '');
      const back = document.querySelector('.detail-header .row a');
      back.textContent = 'Back to preview';
      back.addEventListener('click', event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        history.back();
      });
      // Keep on-page jumps from adding extra Back steps between the two views.
      for (const link of document.querySelectorAll('a[href^="#"]')) {
        link.addEventListener('click', event => {
          if (!plainClick(event)) return;
          const target = document.getElementById(link.hash.slice(1));
          if (!target) return;
          event.preventDefault();
          target.tabIndex = -1;
          target.focus({preventScroll:true});
          target.scrollIntoView({behavior:reduced.matches ? 'instant' : 'smooth'});
        });
      }
    }
  }

  // Treat the portfolio and All work as neighbors, just like adjacent project pages.
  const pathOf = url => new URL(url, location.href).pathname
    .replace(/\/$/, '').replace(/\.html$/, '').replace(/\/index$/, '');
  const viewAll = document.querySelector('#gallery .view-all a');
  const portfolio = document.querySelector('.archive-head a');
  const previous = portfolio || document.querySelector('link[rel="prev"]');
  const next = viewAll || project?.querySelector('.more-work a');
  function directionFrom(url) {
    if (!url) return '';
    const other = new URL(url, location.href);
    if (other.origin !== location.origin) return '';
    const path = pathOf(other);
    if (previous && path === pathOf(previous.href)) return 'next';
    if (next && path === pathOf(next.href)) return 'back';
    return '';
  }

  viewAll?.addEventListener('click', event => {
    if (!plainClick(event)) return;
    const galleryCategory = document.querySelector('#gallery-filter').value;
    history.replaceState({...history.state, galleryCategory}, '');
  });
  portfolio?.addEventListener('click', event => {
    if (!plainClick(event) || !window.navigation?.canGoBack) return;
    // Use the actual Gallery entry when available so Back restores its scroll position.
    const prior = navigation.entries()[navigation.currentEntry.index - 1];
    if (prior && directionFrom(prior.url) === 'next') {
      event.preventDefault();
      history.back();
    }
  });

  // Only pair visible artwork. At the Next link, the previous hero is usually far above the viewport.
  function inView(image) {
    const rect = image.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  }

  let clearTransition;
  function prepareTransition(transition, direction) {
    root.dataset.pageTransition = direction;
    const artwork = [];
    if (project) {
      const hero = project.querySelector('.detail-hero > :last-child');
      if (hero && !inView(hero)) {
        hero.style.viewTransitionName = 'none';
        artwork.push(hero);
      }
    } else {
      for (const image of document.querySelectorAll('#gallery-grid .piece:not([hidden],.leaving-card) .mockup')) {
        if (!inView(image)) continue;
        image.style.viewTransitionName = 'gallery-' + image.closest('.piece').dataset.slug;
        artwork.push(image);
      }
    }
    const cleanup = () => {
      if (clearTransition !== cleanup) return;
      for (const image of artwork) image.style.removeProperty('view-transition-name');
      delete root.dataset.pageTransition;
      clearTransition = null;
    };
    clearTransition = cleanup;
    transition.finished.then(cleanup, cleanup);
  }

  window.addEventListener('pageswap', event => {
    if (!event.viewTransition || reduced.matches || !directionFrom(event.activation?.entry?.url)) return;
    prepareTransition(event.viewTransition, 'leaving');
  });
  window.addEventListener('pagehide', () => {
    try {
      sessionStorage.setItem('portfolioPath', location.pathname);
    } catch { /* Navigation metadata can still identify the previous page. */ }
  });

  function reveal(event) {
    clearTransition?.();
    let source = window.navigation?.activation?.from?.url;
    try {
      source ||= sessionStorage.getItem('portfolioPath');
      sessionStorage.removeItem('portfolioPath');
    } catch { /* Storage can be disabled. */ }
    const direction = directionFrom(source || document.referrer);
    if (viewAll && direction === 'back' && history.state?.galleryCategory) {
      const filter = document.querySelector('#gallery-filter');
      filter.value = history.state.galleryCategory;
      filter.dispatchEvent(new CustomEvent('change', {detail:'restore'}));
    }
    const returning = document.querySelector('#viewer[open] .viewer-surface');
    const entering = project && history.state?.fromPreview;
    if (reduced.matches || (!returning && !entering && !direction)) {
      event.viewTransition?.skipTransition();
      return;
    }
    if (event.viewTransition) {
      if (direction) prepareTransition(event.viewTransition, direction);
      return;
    }
    // A directional entrance also works when the browser cannot share page snapshots.
    const content = returning || project || document.body;
    content.animate?.([
      {opacity:0, transform:'translateY(' + (returning || direction === 'back' ? '-24px' : '32px') + ')'},
      {opacity:1, transform:'translateY(0)'}
    ], {duration:340, easing:'cubic-bezier(.2,.75,.22,1)'});
  }
  window.addEventListener('onpagereveal' in window ? 'pagereveal' : 'pageshow', reveal);
})();
