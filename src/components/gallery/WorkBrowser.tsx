'use client';

import { useRouter } from 'next/navigation';
import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Artwork } from '@/components/gallery/Artwork';
import { Preview } from '@/components/gallery/Preview';
import { TransitionLink } from '@/components/navigation/TransitionLink';
import { useNavigate, usePreviousPath } from '@/components/navigation/TransitionProvider';
import { Icon } from '@/components/ui/icons';
import type { WorkItem } from '@/data/portfolio';
import { filterCards, stopFiltering } from '@/hooks/card-filter';
import { plainClick, reducedMotionQuery } from '@/hooks/dom';
import { createPreviewMotion } from '@/hooks/preview-motion';

type Collection = WorkItem['collection'];
interface Selection { collection: Collection; slugs: string[]; index: number }
/** What history.state keeps so Back can reopen the preview. */
interface PreviewState { slug: string; pageY: number; modalY: number; work: string; gallery: string }

const workFilters = [['all', 'All work'], ['commerce', 'E-commerce'], ['saas', 'SaaS'], ['mobile', 'Mobile']] as const;
const cardIds: Record<string, string> = { 'matjar-online': 'matjar', synctoday: 'sync', 'matjar-pos': 'pos', nazmart: 'nazmart' };

const matchesWork = (categories: string, filter: string) => filter === 'all' || categories.split(' ').includes(filter);
const matchesGallery = (categories: string, filter: string) => filter === 'all' || filter === categories;

export function WorkBrowser({ page, projects, concepts }: { page: 'home' | 'archive'; projects: WorkItem[]; concepts: WorkItem[] }): ReactNode {
  const path = page === 'home' ? '/' : '/work';
  const router = useRouter();
  const navigate = useNavigate();
  const previousPath = usePreviousPath();
  const [workFilter, setWorkFilter] = useState('all');
  const [galleryFilter, setGalleryFilter] = useState('all');
  const [selection, setSelection] = useState<Selection | null>(null);
  const [restore, setRestore] = useState<PreviewState | null>(null);
  const [motion] = useState(createPreviewMotion);
  const latest = useRef<Selection | null>(null);
  const restored = useRef<PreviewState | null>(null);
  const workGrid = useRef<HTMLDivElement>(null);
  const galleryGrid = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const fullDetails = useRef<HTMLAnchorElement>(null);

  const grid = (collection: Collection) => (collection === 'project' ? workGrid : galleryGrid).current!;
  const card = (collection: Collection, slug: string) =>
    grid(collection).querySelector<HTMLElement>(`:scope > [data-slug="${slug}"]:not(.leaving-card)`);
  const current = selection ? [...projects, ...concepts].find(item => item.slug === selection.slugs[selection.index]) : undefined;

  function show(next: Selection) {
    latest.current = next;
    flushSync(() => setSelection(next));
  }

  function open(collection: Collection, slug: string) {
    stopFiltering(grid(collection));
    motion.toggle(viewer.current!, card(collection, slug), () => {
      if (!viewer.current) return;
      const slugs = [...grid(collection).querySelectorAll<HTMLElement>(':scope > [data-slug]:not([hidden], .leaving-card)')]
        .map(element => element.dataset.slug!);
      show({ collection, slugs, index: slugs.indexOf(slug) });
      viewer.current.showModal();
      surface.current!.scrollTop = 0;
    });
  }

  function close() {
    // Forget the preview now. The dialog's close event can arrive after another navigation.
    forgetPreview();
    const shown = latest.current;
    motion.toggle(viewer.current!, shown && card(shown.collection, shown.slugs[shown.index]!), null);
  }

  function step(offset: number) {
    if (motion.isClosing() || !latest.current || latest.current.slugs.length < 2) return;
    motion.finish();
    const panel = surface.current!.querySelector<HTMLElement>('.viewer-body')!;
    motion.step(panel, offset > 0 ? 'next' : 'previous', () => {
      const shown = latest.current;
      if (!shown || !surface.current) return;
      show({ ...shown, index: (shown.index + offset + shown.slugs.length) % shown.slugs.length });
      surface.current.scrollTop = 0;
    });
  }

  // Save the current item, which can differ from the card that opened the dialog.
  function viewDetails(event: MouseEvent<HTMLAnchorElement>) {
    if (!plainClick(event.nativeEvent)) return;
    motion.finish();
    const shown = latest.current;
    if (!shown) return;
    event.preventDefault();
    const slug = shown.slugs[shown.index]!;
    const previewState: PreviewState = {
      slug, pageY: scrollY, modalY: surface.current!.scrollTop, work: workFilter, gallery: galleryFilter,
    };
    history.replaceState({ ...history.state, previewState }, '');
    try {
      sessionStorage.setItem('previewDestination', slug);
    } catch { /* The link still works when storage is disabled. */ }
    navigate(`/work/${slug}`);
  }

  function forgetPreview() {
    if (location.pathname !== path || !history.state?.previewState) return;
    const state = { ...history.state };
    delete state.previewState;
    history.replaceState(state, '');
  }

  function closed() {
    // Ignore a queued close event for a dialog that has since been reopened.
    if (!viewer.current?.open) forgetPreview();
  }

  // Returning to this page: bring back its filters, then (below) the preview itself.
  useLayoutEffect(() => {
    function read() {
      if (location.pathname !== path || viewer.current?.open) return;
      const saved: PreviewState | undefined = history.state?.previewState;
      if (!saved) return;
      const project = projects.some(item => item.slug === saved.slug);
      const list = project ? projects : concepts;
      const matches = project ? matchesWork : matchesGallery;
      const slugs = list.filter(item => matches(item.categories.join(' '), project ? saved.work : saved.gallery))
        .map(item => item.slug as string);
      setWorkFilter(saved.work);
      setGalleryFilter(saved.gallery);
      if (!slugs.includes(saved.slug)) return;
      latest.current = { collection: project ? 'project' : 'concept', slugs, index: slugs.indexOf(saved.slug) };
      setSelection(latest.current);
      setRestore({ ...saved });
    }
    if (page === 'home' && previousPath() === '/work' && history.state?.galleryCategory) {
      // History is only known in the browser, after the server's markup is in place.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setGalleryFilter(history.state.galleryCategory);
    }
    read();
    window.addEventListener('popstate', read);
    window.addEventListener('pageshow', read);
    return () => {
      window.removeEventListener('popstate', read);
      window.removeEventListener('pageshow', read);
    };
  }, [page, path, projects, concepts, previousPath]);

  useLayoutEffect(() => {
    const dialog = viewer.current;
    // Each saved preview is brought back once, even if the page's data is replaced later.
    if (!restore || restored.current === restore || !dialog || dialog.open) return;
    const project = projects.some(item => item.slug === restore.slug);
    const origin = (project ? workGrid : galleryGrid).current
      ?.querySelector<HTMLElement>(`:scope > [data-slug="${restore.slug}"]`);
    if (!origin || origin.hidden) return;
    restored.current = restore;
    window.scrollTo({ top: restore.pageY, behavior: 'instant' });
    (origin.querySelector<HTMLElement>('.project-open') || origin).focus({ preventScroll: true });
    dialog.showModal();
    surface.current!.scrollTop = restore.modalY;
    fullDetails.current?.focus({ preventScroll: true });
  }, [restore, projects]);

  useEffect(() => {
    const grids = [workGrid.current!, galleryGrid.current!];
    const reduced = reducedMotionQuery();
    function stopEffects() {
      for (const element of grids) stopFiltering(element);
      motion.finish();
    }
    reduced.addEventListener('change', stopEffects);
    window.addEventListener('resize', stopEffects);
    return () => {
      reduced.removeEventListener('change', stopEffects);
      window.removeEventListener('resize', stopEffects);
      for (const element of grids) stopFiltering(element);
      motion.abort();
    };
  }, [motion]);

  useEffect(() => {
    if (current) router.prefetch(`/work/${current.slug}`);
  }, [current, router]);

  const work = (
    <section className="wrap section" id="work" key="work">
      <div className="section-head"><h2>{page === 'home' ? 'Selected work' : 'Case studies'}<span>.</span></h2>
        <div className="filters" role="group" aria-label="Filter projects">
          {workFilters.map(([value, label]) => (
            <button key={value} aria-pressed={workFilter === value} data-filter={value} onClick={() => filterCards(
              workGrid.current!, element => matchesWork(element.dataset.type!, value), () => setWorkFilter(value))}>{label}</button>
          ))}
        </div></div>
      <div className="projects" ref={workGrid}>
        {projects.map(item => (
          <article key={item.slug} data-type={item.categories.join(' ')} id={Object.hasOwn(cardIds, item.slug) ? cardIds[item.slug] : undefined} data-slug={item.slug}
            hidden={!matchesWork(item.categories.join(' '), workFilter)}>
            <Artwork cover={item.cover} />
            <div className="caption">
              <div><h3>{item.name}</h3><p>{item.kind}</p></div>
              <button className="button project-open" aria-label={`View ${item.name} case study`} aria-haspopup="dialog"
                onClick={() => open('project', item.slug)}>View project</button>
            </div>
          </article>
        ))}
      </div>
      {!projects.some(item => matchesWork(item.categories.join(' '), workFilter)) &&
        <p className="empty-work">No matching projects. {page === 'home' && <TransitionLink href="/work#work">Browse all work</TransitionLink>}</p>}
    </section>
  );

  const gallery = (
    <section className="wrap section" id="gallery" aria-labelledby="gallery-title" key="gallery">
      <div className="section-head">
        <div>
          <h2 id="gallery-title">{page === 'home' ? 'Gallery' : 'Concept projects'}<span>.</span></h2>
          {page === 'home' && <p>Concept projects for the web and mobile.</p>}
        </div>
        <select id="gallery-filter" aria-label="Filter gallery by category" aria-controls="gallery-grid" value={galleryFilter}
          onChange={event => {
            const value = event.target.value;
            filterCards(galleryGrid.current!, element => matchesGallery(element.dataset.category!, value), () => setGalleryFilter(value));
          }}>
          <option value="all">All categories</option>
          <option value="website">Websites</option>
          <option value="dashboard">Dashboards</option>
          <option value="mobile">Mobile apps</option>
        </select>
      </div>
      <div id="gallery-grid" ref={galleryGrid}>
        {concepts.map(item => (
          <button key={item.slug} className="piece" data-slug={item.slug} data-category={item.categories.join(' ')}
            data-description={item.deck} aria-haspopup="dialog" hidden={!matchesGallery(item.categories.join(' '), galleryFilter)}
            onClick={() => open('concept', item.slug)}>
            <Artwork cover={item.cover} /><strong>{item.name}</strong><span>{item.kind}</span>
          </button>
        ))}
      </div>
      {!concepts.some(item => matchesGallery(item.categories.join(' '), galleryFilter)) &&
        <p className="empty-work">No concepts in this category.</p>}
      {page === 'home' && (
        <div className="view-all">
          <TransitionLink className="button primary" href="/work" onClick={event => {
            if (!plainClick(event.nativeEvent)) return;
            history.replaceState({ ...history.state, galleryCategory: galleryFilter }, '');
          }}><Icon name="grid" />View All</TransitionLink>
        </div>
      )}
    </section>
  );

  return (
    <>
      {page === 'home' ? [work, gallery] : [gallery, work]}
      <Preview ref={viewer} surface={surface} fullDetails={fullDetails} item={current}
        index={selection?.index ?? 0} count={selection?.slugs.length ?? 0}
        onStep={step} onDismiss={close} onClosed={closed} onViewDetails={viewDetails} />
    </>
  );
}
