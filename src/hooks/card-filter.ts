// Animated filtering of a card grid.
import { flushSync } from 'react-dom';
import { reducedMotionQuery } from '@/hooks/dom';

const gridEffects = new WeakMap<Element, Animation[]>();

export function stopFiltering(grid: Element) {
  for (const effect of gridEffects.get(grid) || []) effect.cancel();
  grid.querySelectorAll('.leaving-card').forEach(copy => copy.remove());
  grid.classList.remove('filtering');
  gridEffects.delete(grid);
}

/**
 * Measure both layouts so cards that survive a filter move from their old positions.
 * `update` renders the new filter. Call this from an event handler.
 */
export function filterCards(grid: HTMLElement, matches: (card: HTMLElement) => boolean, update: () => void) {
  const cards = [...grid.querySelectorAll<HTMLElement>(':scope > :not(.leaving-card)')];
  const visible = new Set(cards.filter(matches));
  if (cards.every(card => !card.hidden === visible.has(card))) return flushSync(update);
  const play = !reducedMotionQuery().matches && typeof grid.animate === 'function';
  const before = new Map<HTMLElement, DOMRect>();
  const start = grid.getBoundingClientRect();
  if (play) {
    for (const card of cards) {
      if (!card.hidden) before.set(card, card.getBoundingClientRect());
    }
  }
  stopFiltering(grid);
  flushSync(update);
  if (!play) return;

  const end = grid.getBoundingClientRect();
  const after = new Map([...visible].map(card => [card, card.getBoundingClientRect()]));
  const effects: Animation[] = [];
  const timing = { duration: 360, easing: 'cubic-bezier(.22,.75,.2,1)' };
  gridEffects.set(grid, effects);
  grid.classList.add('filtering');
  for (const [card, old] of before) {
    if (visible.has(card) || old.bottom < 0 || old.top > innerHeight) continue;
    // A noninteractive copy can fade out without occupying a slot in the new grid.
    const copy = card.cloneNode(true) as HTMLElement;
    copy.hidden = false;
    copy.classList.add('leaving-card');
    copy.removeAttribute('id');
    copy.setAttribute('inert', '');
    copy.setAttribute('aria-hidden', 'true');
    Object.assign(copy.style, {
      left: old.left - start.left + 'px', top: old.top - start.top + 'px',
      width: old.width + 'px', height: old.height + 'px',
    });
    grid.append(copy);
    effects.push(copy.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.95)' }],
      { duration: 150, easing: 'ease-out', fill: 'forwards' }));
  }
  for (const [card, box] of after) {
    const old = before.get(card);
    if (old && old.left === box.left && old.top === box.top) continue;
    const from = old
      ? { transform: `translate(${old.left - box.left}px,${old.top - box.top}px)` }
      : { transform: 'translateY(18px) scale(.97)', opacity: 0 };
    const delay = old ? 0 : 55;
    effects.push(card.animate([from, { transform: 'none', opacity: 1 }],
      { ...timing, delay, duration: timing.duration - delay, fill: 'backwards' }));
  }
  const resize = grid.animate([{ height: start.height + 'px' }, { height: end.height + 'px' }], timing);
  effects.push(resize);
  resize.onfinish = () => {
    if (gridEffects.get(grid) === effects) stopFiltering(grid);
  };
}
