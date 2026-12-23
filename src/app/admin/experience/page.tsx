import { AdminShell } from '@/components/admin/AdminShell';
import { AdminFormEnhancer, FormError } from '@/components/admin/AdminFormEnhancer';
import { ServiceUnavailable, SignInUnavailable } from '@/components/admin/Unavailable';
import { Upload } from '@/components/admin/Upload';
import { CompanyMark } from '@/components/sections/Experience';
import { experiencePath as path, loadExperience } from '@/lib/server/experience';
import { requireOwner } from '../session';
import type { WorkQuery } from '../WorkAdmin';

export const dynamic = 'force-dynamic';
export const metadata = { title: { absolute: 'Experience — DevSuzon' } };

export default async function Page({ searchParams }: { searchParams: Promise<WorkQuery> }) {
  const env = await requireOwner(path);
  if (!env) return <SignInUnavailable />;
  const config = await loadExperience(env).catch(() => null);
  if (!config) return <AdminShell path={path}><ServiceUnavailable /></AdminShell>;
  const { edit, create, remove, saved } = await searchParams;
  const { entries, visible, resume, showResume } = config;
  const selected = entries.find(entry => entry.id === (remove ?? edit));
  const revision = <input type="hidden" name="revision" value={config.revision} />;
  if (remove && selected) return (
    <AdminShell path={path}>
      <AdminFormEnhancer action={path}>
        <h3>Delete {selected.company}?</h3>
        <p>This will delete the entry for {selected.position} and its logo. You can unpublish the entry to keep it as a draft.</p>
        {revision}
        <input type="hidden" name="id" value={selected.id} />
        <input type="hidden" name="confirm" value={selected.id} />
        <FormError />
        <div className="row">
          <button className="button danger" name="action" value="delete">Delete permanently</button>
          <a href={path + '?edit=' + selected.id}>Cancel</a>
        </div>
      </AdminFormEnhancer>
    </AdminShell>
  );

  if (selected || create === '1') return (
    <AdminShell path={path}>
      <AdminFormEnhancer action={path} className="work-editor experience-editor" encType="multipart/form-data">
        {revision}
        <input type="hidden" name="id" value={selected?.id ?? ''} />
        <h3>{selected ? 'Edit timeline entry' : 'Add timeline entry'}</h3>
        <label>Company or project<input name="company" required maxLength={100} defaultValue={selected?.company} /></label>
        <div className="work-pair">
          <label>Position or milestone<input name="position" required maxLength={120} defaultValue={selected?.position} /></label>
          <label>Dates (optional)<input name="period" placeholder="Apr 2023 – Present" maxLength={80} defaultValue={selected?.period} /></label>
        </div>
        <label>Achievements<textarea name="achievements" required rows={6} maxLength={2500} defaultValue={selected?.achievements.join('\n')} /></label>
        <small>Enter one achievement per line, up to 12.</small>
        <Upload name="logo" label="Company logo (optional)" current={<CompanyMark company={selected?.company ?? ''} logo={selected?.logo} />} />
        <small>Choose a JPEG, PNG or WebP under 4 MB. Without a logo, the timeline shows initials.</small>
        <div className="work-choices">
          {selected?.logo && <label><input type="checkbox" name="removeLogo" />Remove logo</label>}
          <label><input type="checkbox" name="published" defaultChecked={selected?.published ?? false} />Publish entry</label>
        </div>
        <FormError />
        <div className="row">
          <button className="button primary" name="action" value="save">Save entry</button>
          <a href={path}>Cancel</a>
          {selected && <a className="delete-work" href={path + '?remove=' + selected.id}>Delete entry</a>}
        </div>
      </AdminFormEnhancer>
    </AdminShell>
  );

  return (
    <AdminShell path={path}>
      {saved === '1' && <p className="notice" role="status">{visible ? 'Changes saved.' : 'Saved. The section is hidden.'}</p>}
      {(edit || remove) && <p className="alert" role="alert">This entry no longer exists.</p>}
      <div className="work-toolbar">
        <span>{entries.filter(entry => entry.published).length} published · {entries.filter(entry => !entry.published).length} drafts</span>
        <a className="button primary" href={path + '?create=1'}>Add entry</a>
      </div>
      <div className="work-inventory experience-inventory">
        {!entries.length && <p>Add a position or career milestone to start your timeline.</p>}
        {entries.map((item, index) => (
          <AdminFormEnhancer className="work-row" action={path} key={item.id}>
            {revision}
            <input type="hidden" name="id" value={item.id} />
            <CompanyMark {...item} />
            <div className="work-info">
              <a href={path + '?edit=' + item.id}>{item.company}</a>
              <span>{item.position}</span>
              <div className="work-status">
                <span className={item.published ? 'live' : 'draft'}>{item.published ? 'Published' : 'Draft'}</span>
                {item.period && <span>{item.period}</span>}
              </div>
            </div>
            <div className="work-actions">
              <button aria-label={'Move ' + item.company + ' up'} name="action" value="up" disabled={!index}>↑</button>
              <button aria-label={'Move ' + item.company + ' down'} name="action" value="down" disabled={index === entries.length - 1}>↓</button>
              <button name="action" value={item.published ? 'unpublish' : 'publish'}>{item.published ? 'Unpublish' : 'Publish'}</button>
              <a className="edit-item" href={path + '?edit=' + item.id} aria-label={'Edit ' + item.company}>Edit</a>
            </div>
            <FormError />
          </AdminFormEnhancer>
        ))}
      </div>
      <AdminFormEnhancer className="work-editor experience-editor" action={path} encType="multipart/form-data">
        {revision}
        <label className="toggle"><input type="checkbox" name="visible" defaultChecked={visible} />Show on homepage</label>
        <label>Section heading<input name="heading" required maxLength={80} defaultValue={config.heading} /></label>
        <label>Introduction<textarea name="intro" rows={3} maxLength={400} defaultValue={config.intro} /></label>
        <div className="work-group">
          <h3>Résumé</h3>
          <small>Current file · {resume?.name ?? 'Portfolio résumé'}</small>
          <small>The PDF is independent of timeline edits. Upload a new copy when your résumé changes.</small>
          <div className="work-upload">
            <label>Upload résumé (PDF, up to 3 MB)<input name="resume" type="file" accept="application/pdf,.pdf" /></label>
          </div>
          <div className="work-choices">
            <label><input type="checkbox" name="showResume" defaultChecked={showResume} />Show download button</label>
            {resume && <label><input type="checkbox" name="restore" />Remove upload and restore portfolio résumé</label>}
          </div>
          {visible && showResume && <a href="/api/resume" className="text-link" download>Download current résumé</a>}
        </div>
        <FormError />
        <div className="row">
          <button className="button primary" name="action" value="settings">Save settings</button>
          {visible && (showResume || entries.some(item => item.published)) && <a href="/#experience" target="_blank" rel="noopener" className="reply">View section ↗</a>}
        </div>
      </AdminFormEnhancer>
    </AdminShell>
  );
}
