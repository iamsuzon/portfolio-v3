'use client';

import { useRef, useState, type ReactNode } from 'react';
import { collections, type ManagedItem, type WorkPath } from '@/data/work-management';
import { AdminFormEnhancer, FormError } from './AdminFormEnhancer';
import { Upload } from './Upload';
import { WorkThumbnail } from './WorkThumbnail';

// Keep stable keys when reordering so selected files and unsaved text stay with their rows.
function Blocks({ title, label, count, children }: {
  title: string; label: string; count: number; children: (key: number) => ReactNode;
}) {
  const [keys, setKeys] = useState(() => Array.from({ length: count }, (_, i) => i));
  const counter = useRef(count);
  function move(index: number, by: number) {
    const updated = keys.slice();
    updated.splice(index + by, 0, ...updated.splice(index, 1));
    setKeys(updated);
  }
  return (
    <div className="work-group">
      <h3>{title}</h3>
      {keys.map((key, index) => (
        <div key={key} className="work-block">
          <div className="work-actions">
            <strong>{label} {index + 1}</strong>
            <button type="button" disabled={!index} aria-label={'Move ' + label + ' up'} onClick={() => move(index, -1)}>↑</button>
            <button type="button" disabled={index === keys.length - 1} aria-label={'Move ' + label + ' down'} onClick={() => move(index, 1)}>↓</button>
            <button type="button" onClick={() => setKeys(keys.filter(id => id !== key))}>Remove</button>
          </div>
          {children(key)}
        </div>
      ))}
      {keys.length < 10 && <button type="button" className="button add-block" onClick={() => setKeys([...keys, counter.current++])}>Add {label}</button>}
    </div>
  );
}

export function WorkEditor({ path, item, revision }: { path: WorkPath; item?: ManagedItem; revision: string }) {
  const { collection, singular, categories } = collections[path];
  const [published, setPublished] = useState(item?.published ?? false);
  return (
    <AdminFormEnhancer className="work-editor" encType="multipart/form-data" action={path}>
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="original" value={item?.slug ?? ''} />
      <input type="hidden" name="action" value="save" />
      <div className="work-toolbar">
        <h3>{item ? 'Edit' : 'New'} {singular}</h3>
        <a className="reply" href={path}>Back to list</a>
      </div>
      <div className="work-pair">
        <label>Name<input name="name" required maxLength={80} defaultValue={item?.name} /></label>
        <label>URL slug<input name="slug" placeholder="Generated from name" maxLength={80} defaultValue={item?.slug} readOnly={!!item} /></label>
      </div>
      <small>{item ? 'The URL stays fixed so existing links keep working.' : 'Choose a unique slug or leave it blank. The URL is fixed after creation.'}</small>
      <label>Subtitle<input name="kind" required maxLength={120} defaultValue={item?.kind} placeholder={collection === 'project' ? 'E-commerce platform · UAE' : 'Travel website'} /></label>
      <label>Description<textarea name="deck" rows={3} required maxLength={700} defaultValue={item?.deck} /></label>
      <fieldset className="work-choices">
        <legend>{collection === 'project' ? 'Categories' : 'Category'}</legend>
        {Object.entries(categories).map(([key, label]) => (
          <label key={key}><input type={collection === 'project' ? 'checkbox' : 'radio'} name="category" value={key}
            required={collection === 'concept'} defaultChecked={item?.categories.includes(key)} />{label}</label>
        ))}
      </fieldset>
      <label>Tags (comma-separated)<input name="tags" maxLength={400} defaultValue={item?.tags.join(', ')} placeholder="Next.js, TypeScript" /></label>
      <div className="work-pair">
        <label>Website URL (optional)<input name="href" type="url" maxLength={1000} placeholder="https://" defaultValue={item?.visit?.href} /></label>
        <label>Link label<input name="label" maxLength={50} placeholder="Visit website" defaultValue={item?.visit?.label} /></label>
      </div>
      <div className="work-group">
        <h3>Cover image</h3>
        <small>Use a landscape JPEG, PNG or WebP. Keep new uploads under 4 MB combined per save.</small>
        <Upload name="cover" label={item ? 'Replace cover' : 'Choose cover'} current={item && <WorkThumbnail cover={item.cover} />} />
      </div>
      <Blocks title={collection === 'project' ? 'Project story' : 'Design story'} label="section" count={item?.story.length ?? 0}>
        {key => <>
          <label>Heading<input name="heading" required maxLength={120} defaultValue={item?.story[key]?.heading} /></label>
          <label>Story text<textarea name="body" required maxLength={3000} rows={4} defaultValue={item?.story[key]?.body} /></label>
        </>}
      </Blocks>
      <Blocks title="Detail images" label="image" count={item?.screens.length ?? 0}>
        {key => {
          const screen = item?.screens[key];
          return <>
            <input type="hidden" name="prior" value={screen?.src ?? ''} />
            <Upload name="screen" label={screen ? 'Replace image' : 'Choose image'} current={screen && <img src={screen.src} alt={screen.caption} />} />
            <label>Caption<input name="caption" required maxLength={300} defaultValue={screen?.caption} /></label>
          </>;
        }}
      </Blocks>
      <div className="work-group">
        <h3>Visibility</h3>
        <div className="work-choices">
          <label><input type="checkbox" name="published" checked={published} onChange={event => setPublished(event.target.checked)} />Published</label>
          <label><input type="checkbox" name="featured" defaultChecked={item?.featured ?? true} />Feature on homepage</label>
        </div>
        <small>{published ? 'Published work appears in the archive. Featured work also appears on the homepage.' : 'Drafts are visible only to you, even when featured.'}</small>
      </div>
      <FormError />
      <div className="row">
        <button className="button primary">{published ? (item?.published ? 'Save changes' : 'Publish ' + singular) : 'Save draft'}</button>
        <a href={path}>Cancel</a>
        {item && <a className="delete-work" href={path + '?remove=' + item.slug}>Delete {singular}</a>}
      </div>
    </AdminFormEnhancer>
  );
}
