import type { CSSProperties } from 'react';
import type { Cover } from '@/data/portfolio';

export function Artwork({ cover, eager = false }: { cover: Cover; eager?: boolean }) {
  if (cover.type === 'image') return <img className="mockup" {...cover.image} loading={eager ? 'eager' : 'lazy'} alt="" />;
  if (cover.type === 'mockup') return <span className="mockup" style={{ '--tile': cover.tile } as CSSProperties} />;
  const images = cover.images.map(({ src, width, height }) => (
    <img key={src} src={src} width={width} height={height} loading={cover.lazy && !eager ? 'lazy' : undefined} alt="" />
  ));
  return (
    <div className={`cover ${cover.className}`} aria-hidden="true">
      {cover.type === 'browser' ? <div className="browser"><span />{images}</div> : images}
    </div>
  );
}
