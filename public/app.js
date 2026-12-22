const $ = (selector) => document.querySelector(selector);
const face = $('.face');
if (face) {
  const gaze = face.querySelector('.gaze');
  const mouth = face.querySelector('.mouth');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let pointer, frame;

  function follow() {
    frame = null;
    const box = face.getBoundingClientRect();
    if (!box.width || box.bottom <= 0 || box.top >= innerHeight) return;

    // Measure from the midpoint of the eyes in the original artwork.
    const dx = (pointer.x - box.left) * 1254 / box.width - 528;
    const dy = (pointer.y - box.top) * 1254 / box.height - 379;
    const distance = Math.hypot(dx, dy, 190);
    const x = 42 * dx / distance;
    const y = 24 * dy / distance;
    gaze.style.transform = `translate(${x}px, ${y}px)`;
    mouth.style.transform = `translate(${x * .42}px, ${y * .42}px)`;
    face.classList.add('tracking');
  }
  function schedule() {
    if (pointer && !frame) frame = requestAnimationFrame(follow);
  }
  function reset() {
    cancelAnimationFrame(frame);
    pointer = frame = null;
    face.classList.remove('tracking');
    gaze.style.transform = mouth.style.transform = '';
  }
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reducedMotion.matches) return;
    pointer = {x: event.clientX, y: event.clientY};
    schedule();
  });
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule);
  document.documentElement.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  reducedMotion.addEventListener('change', reset);
}

const menu = $('#menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#navigation').classList.toggle('open', open);
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggleMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});
const viewer = $('#viewer');
const surface = viewer.querySelector('.viewer-surface');
const panel = surface.querySelector('.viewer-body');
const viewerImage = $('#viewer-image');
const projects = [...document.querySelectorAll('.projects article')];
const pieces = [...document.querySelectorAll('.piece')];
let items = [];
let current = 0;

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const galleryFilter = $('#gallery-filter');
const gridEffects = new Map();

function stopFiltering(grid) {
  for (const effect of gridEffects.get(grid) || []) effect.cancel();
  grid.querySelectorAll('.leaving-card').forEach(copy => copy.remove());
  grid.classList.remove('filtering');
  gridEffects.delete(grid);
}

// Measure both layouts so cards that survive a filter move from their old positions.
function filterCards(cards, matches, animate) {
  const grid = cards[0].parentElement;
  const visible = new Set(cards.filter(matches));
  if (cards.every(card => !card.hidden === visible.has(card))) return;
  const play = animate && !motion.matches && grid.animate;
  const before = new Map();
  const start = grid.getBoundingClientRect();
  if (play) {
    for (const card of cards) {
      if (!card.hidden) before.set(card, card.getBoundingClientRect());
    }
  }
  stopFiltering(grid);
  for (const card of cards) card.hidden = !visible.has(card);
  if (!play) return;

  const end = grid.getBoundingClientRect();
  const after = new Map([...visible].map(card => [card, card.getBoundingClientRect()]));
  const effects = [];
  const timing = {duration:360, easing:'cubic-bezier(.22,.75,.2,1)'};
  gridEffects.set(grid, effects);
  grid.classList.add('filtering');
  for (const [card, old] of before) {
    if (visible.has(card) || old.bottom < 0 || old.top > innerHeight) continue;
    // A noninteractive copy can fade out without occupying a slot in the new grid.
    const copy = card.cloneNode(true);
    copy.hidden = false;
    copy.classList.add('leaving-card');
    copy.removeAttribute('id');
    copy.setAttribute('inert', '');
    copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, {
      left:old.left - start.left + 'px', top:old.top - start.top + 'px',
      width:old.width + 'px', height:old.height + 'px'
    });
    grid.append(copy);
    effects.push(copy.animate([{opacity:1}, {opacity:0, transform:'scale(.95)'}],
      {duration:150, easing:'ease-out', fill:'forwards'}));
  }
  for (const [card, box] of after) {
    const old = before.get(card);
    if (old && old.left === box.left && old.top === box.top) continue;
    const from = old
      ? {transform:`translate(${old.left - box.left}px,${old.top - box.top}px)`}
      : {transform:'translateY(18px) scale(.97)', opacity:0};
    const delay = old ? 0 : 55;
    effects.push(card.animate([from, {transform:'none', opacity:1}],
      {...timing, delay, duration:timing.duration - delay, fill:'backwards'}));
  }
  const resize = grid.animate([{height:start.height + 'px'}, {height:end.height + 'px'}], timing);
  effects.push(resize);
  resize.onfinish = () => {
    if (gridEffects.get(grid) === effects) stopFiltering(grid);
  };
}

function filterWork(type, animate) {
  for (const btn of filterButtons) btn.setAttribute('aria-pressed', String(btn.dataset.filter === type));
  filterCards(projects, card => type === 'all' || card.dataset.type.split(' ').includes(type), animate);
}
function filterGallery(animate) {
  const category = galleryFilter.value;
  filterCards(pieces, card => category === 'all' || category === card.dataset.category, animate);
}
for (const btn of filterButtons) btn.onclick = () => filterWork(btn.dataset.filter, true);
galleryFilter.onchange = event => filterGallery(event.detail !== 'restore');

// The grid and the dialog take turns owning the same artwork as the detail page.
let previewTransition, fallback, closing = false;
function clearPreviewSource() {
  $('.preview-source')?.classList.remove('preview-source');
  delete document.documentElement.dataset.previewTransition;
  previewTransition = null;
}
function finishPreviewTransition() {
  if (previewTransition) {
    previewTransition.transition.skipTransition();
    previewTransition.update();
    clearPreviewSource();
  }
  fallback?.cancel();
  fallback = null;
  if (closing && viewer.open) viewer.close();
  closing = false;
}

function animatePreview(kind, change) {
  document.documentElement.dataset.previewTransition = kind;
  // Rapid taps can arrive before the browser captures the old frame.
  // Complete each change once, even when its animation is interrupted.
  function update() {
    const apply = change;
    change = null;
    apply?.();
  }
  const transition = document.startViewTransition(update);
  previewTransition = {transition, update};
  const cleanup = () => {
    if (previewTransition?.transition === transition) clearPreviewSource();
  };
  transition.finished.then(cleanup, cleanup);
}

function transitionPreview(item, open) {
  if (closing) return;
  finishPreviewTransition();
  swipe = null;
  const change = open || (() => viewer.close());
  if (motion.matches) return change();

  if (document.startViewTransition) {
    item ||= items[current];
    const art = item.querySelector('.cover, .mockup');
    const box = art.getBoundingClientRect();
    if (box.bottom > 0 && box.top < innerHeight) item.classList.add('preview-source');
    return animatePreview(open ? 'open' : 'close', change);
  }

  if (!viewer.animate) return change();
  if (open) open();
  closing = !open;
  const frames = [{opacity:0, transform:'translateY(32px)'}, {opacity:1, transform:'translateY(0)'}];
  const animation = viewer.animate(open ? frames : frames.reverse(),
    {duration:340, easing:'cubic-bezier(.2,.75,.22,1)', fill:'both'});
  fallback = animation;
  animation.onfinish = () => {
    if (fallback === animation) finishPreviewTransition();
  };
}

function stopEffects() {
  swipe = null;
  for (const grid of gridEffects.keys()) stopFiltering(grid);
  finishPreviewTransition();
}
motion.addEventListener('change', stopEffects);
window.addEventListener('resize', stopEffects);

function preview(index) {
  current = (index + items.length) % items.length;
  const item = items[current];
  const concept = item.matches('.piece');
  const artwork = item.querySelector('.cover, .mockup').cloneNode(true);
  artwork.querySelectorAll('img').forEach(img => img.loading = 'eager');
  viewerImage.replaceChildren(artwork);
  $('#collection').textContent = concept ? 'Gallery' : 'Selected work';
  $('#viewer-count').textContent = (current + 1) + ' / ' + items.length;
  $('#viewer-kind').textContent = item.querySelector(concept ? 'span:last-child' : '.caption p').textContent;
  $('#viewer-title').textContent = item.querySelector(concept ? 'strong' : 'h3').textContent;
  $('#viewer-description').textContent = concept ? item.dataset.description :
    item.querySelector('template').content.querySelector('.summary').textContent;
  const visit = $('#visit');
  visit.hidden = concept;
  if (!concept) {
    const source = item.querySelector('template').content.querySelector('a');
    visit.href = source.getAttribute('href');
    visit.textContent = source.textContent;
  }
  $('#full-details').href = item.dataset.slug + '.html';
  surface.scrollTop = 0;
}

function openPreview(group, item) {
  items = group.filter(entry => !entry.hidden);
  $('.viewer-actions').hidden = items.length < 2;
  preview(items.indexOf(item));
  viewer.showModal();
  surface.scrollTop = 0;
}

for (const group of [projects, pieces]) {
  for (const item of group) {
    const trigger = item.querySelector('.project-open') || item;
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.onclick = () => {
      stopFiltering(item.parentElement);
      transitionPreview(item, () => openPreview(group, item));
    };
  }
}
viewer.querySelector('.close').onclick = () => transitionPreview();
viewer.addEventListener('cancel', event => {
  event.preventDefault();
  transitionPreview();
});
// Keep focus, the live region and the controls in place while replacing the artwork and text.
let swipe;
function navigate(step) {
  if (closing || items.length < 2) return;
  finishPreviewTransition();
  const change = () => preview(current + step);
  if (motion.matches) return change();
  if (document.startViewTransition) {
    return animatePreview(step > 0 ? 'next' : 'previous', change);
  }
  change();
  fallback = panel.animate?.([
    {opacity:0, transform:step > 0 ? 'translateY(32px)' : 'translateY(-24px)'},
    {opacity:1, transform:'translateY(0)'}
  ], {duration:340, easing:'cubic-bezier(.2,.75,.22,1)'});
}

$('#previous').onclick = () => navigate(-1);
$('#next').onclick = () => navigate(1);
viewer.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || items.length < 2) return;
  if (e.key === 'ArrowLeft') navigate(-1);
  if (e.key === 'ArrowRight') navigate(1);
});
panel.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !e.isPrimary || closing || items.length < 2 || e.target.closest('a')) return;
  swipe = {x:e.clientX, y:e.clientY};
});
function endSwipe(e) {
  if (!swipe || !e.isPrimary) return;
  const {x, y} = swipe;
  const dx = e.clientX - x;
  swipe = null;
  if (e.type === 'pointerup' && Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(e.clientY - y)) {
    navigate(dx < 0 ? 1 : -1);
  }
}
panel.addEventListener('pointercancel', endSwipe);
panel.addEventListener('pointerup', endSwipe);

// Save the current item, which can differ from the card that opened the dialog.
const fullDetails = $('#full-details');
fullDetails.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  swipe = null;
  finishPreviewTransition();
  const previewState = {
    slug: items[current].dataset.slug, pageY: scrollY, modalY: surface.scrollTop,
    work: $('[data-filter][aria-pressed="true"]').dataset.filter,
    gallery: $('#gallery-filter').value
  };
  history.replaceState({...history.state, previewState}, '');
  try {
    sessionStorage.setItem('previewDestination', previewState.slug);
  } catch { /* The link still works when storage is disabled. */ }
});

function restorePreview() {
  const saved = history.state?.previewState;
  if (!saved || viewer.open) return;
  const group = projects.some(item => item.dataset.slug === saved.slug) ? projects : pieces;
  const item = group.find(entry => entry.dataset.slug === saved.slug);
  if (!item) return;
  filterWork(saved.work, false);
  galleryFilter.value = saved.gallery;
  filterGallery(false);
  if (item.hidden) return;
  window.scrollTo({top:saved.pageY, behavior:'instant'});
  (item.querySelector('.project-open') || item).focus({preventScroll:true});
  openPreview(group, item);
  surface.scrollTop = saved.modalY;
  fullDetails.focus({preventScroll:true});
}
restorePreview();
window.addEventListener('pagereveal', restorePreview);
window.addEventListener('pageshow', restorePreview);
window.addEventListener('popstate', restorePreview);
viewer.addEventListener('close', () => {
  if (!history.state?.previewState) return;
  const {previewState, ...rest} = history.state;
  history.replaceState(rest, '');
});

if ($('#brief')) {
  initContact();
}

function initContact() {
  const clock = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Dhaka',hour:'numeric',minute:'2-digit'});
  function updateTime(){ $('#localtime').textContent = clock.format(new Date()); }
  updateTime();
  setInterval(updateTime,15000);
  const email = 'misujon01@gmail.com';
  const form = $('#brief');
  function getBrief(){
    return 'Hi Suzon,\n\nI’m ' + $('#name').value.trim() + '. I’m interested in ' +
      $('#topic').value.toLowerCase() + '.\n\n' + $('#message').value.trim() + '\n\nThanks,\n' + $('#name').value.trim();
  }
  for (const field of [$('#name'), $('#message')]) {
    field.oninput = () => field.setCustomValidity(field.value.trim() ? '' : 'Please enter some text.');
  }
  const fields = $('#brief-fields');
  const status = $('#form-status');
  const note = status.textContent;
  const success = $('#brief-success');
  const submitLabel = $('#send-brief span');
  const sendLabel = submitLabel.textContent;
  let lastBody, requestId;
  form.onsubmit = async event => {
    event.preventDefault();
    if (fields.disabled || !form.reportValidity()) return;
    const details = Object.fromEntries(new FormData(form));
    // A timed-out request may have reached the inbox. Reuse its ID for an unchanged retry.
    const body = JSON.stringify(details);
    if (body !== lastBody) {
      requestId = crypto.randomUUID();
      lastBody = body;
    }
    fields.disabled = true;
    fields.setAttribute('aria-busy','true');
    submitLabel.textContent = 'Sending…';
    status.classList.remove('error');
    status.textContent = 'Sending your message…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.action, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...details, requestId}), signal:controller.signal
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        status.textContent = result.message || 'Please check your details and try again.';
        status.classList.add('error');
        return;
      }
      lastBody = null;
      form.reset();
      success.hidden = false;
      form.classList.add('sent');
      success.querySelector('h3').focus();
    } catch {
      status.textContent = 'Couldn’t confirm delivery. Your text is still here. Check your connection and try again.';
      status.classList.add('error');
    } finally {
      clearTimeout(timeout);
      fields.removeAttribute('aria-busy');
      fields.disabled = !success.hidden;
      submitLabel.textContent = sendLabel;
    }
  };
  $('#another-brief').onclick = () => {
    form.classList.remove('sent');
    success.hidden = true;
    fields.disabled = false;
    status.textContent = note;
    $('#name').focus();
  };
  async function copyText(value, status, confirmation){
    const initial = status.textContent;
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = confirmation;
    } catch {
      window.prompt('Select and copy the text below',value);
      return;
    }
    setTimeout(()=>{ if(status.textContent === confirmation) status.textContent = initial === confirmation ? '' : initial; },3500);
  }
  $('#copy-email').onclick = () => copyText(email,$('#copy-status'),'Copied');
  $('#copy-brief').onclick = () => {
    if(form.reportValidity()) copyText(getBrief(), status, 'Brief copied.');
  };
}
