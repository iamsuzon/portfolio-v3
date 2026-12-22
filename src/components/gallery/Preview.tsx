'use client';

import { type MouseEvent, type ReactNode, type Ref, type RefObject, useRef } from 'react';
import { Artwork } from '@/components/gallery/Artwork';
import { Icon } from '@/components/ui/icons';
import type { WorkItem } from '@/data/portfolio';

interface PreviewProps {
  ref: Ref<HTMLDialogElement>;
  surface: RefObject<HTMLDivElement | null>;
  fullDetails: RefObject<HTMLAnchorElement | null>;
  item?: WorkItem;
  index: number;
  count: number;
  onStep(step: number): void;
  onDismiss(): void;
  onClosed(): void;
  onViewDetails(event: MouseEvent<HTMLAnchorElement>): void;
}

// showModal looks for the attribute, which React's autoFocus prop does not render.
const autofocus = (button: HTMLButtonElement | null) => button?.setAttribute('autofocus', '');

export function Preview({ ref, surface, fullDetails, item, index, count, onStep, onDismiss, onClosed, onViewDetails }: PreviewProps): ReactNode {
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const concept = item?.collection === 'concept';
  const visit = concept ? undefined : item?.visit;

  // Keep focus, the live region and the controls in place while replacing the artwork and text.
  function endSwipe(event: React.PointerEvent) {
    const start = swipe.current;
    if (!start || !event.isPrimary) return;
    swipe.current = null;
    const dx = event.clientX - start.x;
    if (event.type === 'pointerup' && Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(event.clientY - start.y)) {
      onStep(dx < 0 ? 1 : -1);
    }
  }

  return (
    <dialog ref={ref} id="viewer" aria-labelledby="viewer-title" aria-describedby="viewer-description"
      onCancel={event => {
        event.preventDefault();
        swipe.current = null;
        onDismiss();
      }}
      onClose={onClosed}
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || count < 2) return;
        if (event.key === 'ArrowLeft') onStep(-1);
        if (event.key === 'ArrowRight') onStep(1);
      }}>
      <div ref={surface} className="viewer-surface">
        <div className="dialog-head wrap">
          <div className="row"><Icon name="grid" /><span id="collection">{item && (concept ? 'Gallery' : 'Selected work')}</span></div>
          <div className="viewer-actions" hidden={Boolean(item) && count < 2}>
            <button id="previous" aria-label="Previous item" onClick={() => onStep(-1)}><Icon name="previous" /></button>
            <span id="viewer-count">{item && `${index + 1} / ${count}`}</span>
            <button id="next" aria-label="Next item" onClick={() => onStep(1)}><Icon name="next" /></button>
          </div>
          <button ref={autofocus} className="close" aria-label="Close preview" onClick={() => {
            swipe.current = null;
            onDismiss();
          }}><Icon name="close" /></button>
        </div>
        <div ref={panel} className="viewer-body wrap"
          onPointerDown={event => {
            if (event.pointerType !== 'touch' || !event.isPrimary || count < 2 || (event.target as Element).closest('a')) return;
            swipe.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerCancel={endSwipe}
          onPointerUp={endSwipe}>
          <div id="viewer-image" className="viewer-art" aria-hidden="true">
            {item && <Artwork key={item.slug} cover={item.cover} eager />}
          </div>
          <div className="viewer-info">
            <div aria-live="polite" aria-atomic="true">
              <p className="kind" id="viewer-kind">{item?.kind}</p>
              <h2 id="viewer-title">{item?.name}</h2>
              <p id="viewer-description" className="viewer-description">{item?.deck}</p>
            </div>
            <div className="preview-links">
              <a ref={fullDetails} id="full-details" className="button primary" href={item && `/work/${item.slug}`} onClick={onViewDetails}>View full details</a>
              <a id="visit" target="_blank" rel="noopener" href={visit?.href} hidden={!visit}>{visit?.label}</a>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
