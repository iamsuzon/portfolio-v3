export type PageDirection = 'next' | 'back' | '';

// Use the published order on the page being left, including newly added items.
export function pageDirection(from: string, to: string): PageDirection {
  if (from === '/' && to === '/work') return 'next';
  if (from === '/work' && to === '/') return 'back';
  const detail = document.querySelector<HTMLElement>('main[data-project]');
  if (!detail || from !== '/work/' + detail.dataset.project) return '';
  if (to === detail.querySelector('a[rel="next"]')?.getAttribute('href')) return 'next';
  if (to === '/work/' + detail.dataset.previous) return 'back';
  return '';
}
