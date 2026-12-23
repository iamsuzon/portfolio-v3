import { AdminFormEnhancer, FormError } from '@/components/admin/AdminFormEnhancer';
import { AdminShell } from '@/components/admin/AdminShell';
import { ServiceUnavailable, SignInUnavailable } from '@/components/admin/Unavailable';
import { WorkEditor } from '@/components/admin/WorkEditor';
import { WorkThumbnail } from '@/components/admin/WorkThumbnail';
import { collections, type WorkPath } from '@/data/work-management';
import { loadCatalog } from '@/lib/server/work';
import { requireOwner } from './session';

export type WorkQuery = Record<string, string | string[] | undefined>;

export async function WorkAdmin({ path, searchParams }: { path: WorkPath; searchParams: Promise<WorkQuery> }) {
  const env = await requireOwner(path);
  if (!env) return <SignInUnavailable />;
  const catalog = await loadCatalog(env).catch(() => null);
  if (!catalog) return <AdminShell path={path}><ServiceUnavailable /></AdminShell>;
  const { revision } = catalog;
  const { collection, singular } = collections[path];
  const items = catalog.items.filter(entry => entry.collection === collection);
  const { edit, create, remove, saved, deleted } = await searchParams;
  const selected = items.find(entry => entry.slug === (remove ?? edit));
  const live = items.filter(item => item.published);
  const title = collection === 'project' ? 'projects' : 'gallery';

  if (remove !== undefined && selected) return (
    <AdminShell path={path}>
      <AdminFormEnhancer action={path}>
        <h3>Delete {selected.name}?</h3>
        <p>This removes the {singular}, its detail page and its uploaded images. You can unpublish it instead to keep a draft.</p>
        <input type="hidden" name="revision" value={revision} />
        <input type="hidden" name="original" value={selected.slug} />
        <input type="hidden" name="confirm" value={selected.slug} />
        <FormError />
        <div className="row">
          <button className="button danger" name="action" value="delete">Delete permanently</button>
          <a href={path + '?edit=' + selected.slug}>Cancel</a>
        </div>
      </AdminFormEnhancer>
    </AdminShell>
  );

  if (selected || create === '1') return (
    <AdminShell path={path}>
      <WorkEditor path={path} item={selected} revision={revision} />
    </AdminShell>
  );

  return (
    <AdminShell path={path}>
      {(edit !== undefined || remove !== undefined) && <p className="alert" role="alert">This {singular} no longer exists.</p>}
      {deleted && <p className="notice" role="status">Deleted successfully.</p>}
      <div className="work-toolbar">
        <span>{live.length} published · {live.filter(item => item.featured).length} on homepage · {items.length - live.length} drafts</span>
        <a href={path + '?create=1'} className="button primary">Add {singular}</a>
      </div>
      <div className="work-inventory">
        {!items.length && <p>No {singular}s yet. Add your first {singular} to get started.</p>}
        {items.map((item, index) => (
          <AdminFormEnhancer className="work-row" action={path} key={item.slug} id={'item-' + item.slug}>
            <input type="hidden" name="revision" value={revision} />
            <input type="hidden" name="original" value={item.slug} />
            <WorkThumbnail cover={item.cover} />
            <div className="work-info">
              <a href={path + '?edit=' + item.slug}>{item.name}</a>
              <span>{item.kind}</span>
              <div className="work-status">
                <span className={item.published ? 'live' : 'draft'}>{item.published ? 'Published' : 'Draft'}</span>
                {item.featured && item.published && <span>Homepage</span>}
                {saved === item.slug && <span className="saved-work" role="status">Saved</span>}
              </div>
            </div>
            <div className="work-actions">
              <button aria-label={'Move ' + item.name + ' up'} name="action" value="up" disabled={index === 0}>↑</button>
              <button aria-label={'Move ' + item.name + ' down'} name="action" value="down" disabled={index === items.length - 1}>↓</button>
              {item.published && <a href={'/work/' + item.slug} target="_blank" rel="noopener" aria-label={'View ' + item.name}>View</a>}
              <button name="action" value={item.published ? 'unpublish' : 'publish'}>{item.published ? 'Unpublish' : 'Publish'}</button>
              <a className="edit-item" href={path + '?edit=' + item.slug} aria-label={'Edit ' + item.name}>Edit</a>
            </div>
            <FormError />
          </AdminFormEnhancer>
        ))}
      </div>
      <a className="reply" href={'/work#' + (collection === 'project' ? 'work' : 'gallery')} target="_blank" rel="noopener">View {title} on site ↗</a>
    </AdminShell>
  );
}
