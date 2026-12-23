import type { Cover } from '@/data/portfolio';
import { Artwork } from '../gallery/Artwork';

export function WorkThumbnail({ cover }: { cover: Cover }) {
  // The admin policy blocks inline styles. Select the original sprite by tile instead.
  return (
    <div className="work-thumb" aria-hidden="true">
      {cover.type === 'mockup' ? <span className="mockup" data-tile={cover.tile} /> : <Artwork cover={cover} />}
    </div>
  );
}
