import { AdminShell } from '@/components/admin/AdminShell';
import { AdminFormEnhancer, FormError } from '@/components/admin/AdminFormEnhancer';
import { ServiceUnavailable, SignInUnavailable } from '@/components/admin/Unavailable';
import { Upload } from '@/components/admin/Upload';
import { loadAbout, originalPortrait } from '@/lib/server/about';
import { requireOwner } from '../session';

export const dynamic = 'force-dynamic';
export const metadata = { title: { absolute: 'Behind the code — DevSuzon' } };

export default async function Page({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const path = '/admin/about';
  const env = await requireOwner(path);
  if (!env) return <SignInUnavailable />;
  const config = await loadAbout(env).catch(() => null);
  if (!config) return <AdminShell path={path}><ServiceUnavailable /></AdminShell>;
  const { saved } = await searchParams;
  return (
    <AdminShell path={path}>
      {saved === '1' && <p className="notice" role="status">
        {config.visible ? 'Your changes are live.' : 'Saved. This section is hidden from visitors.'}
      </p>}
      <AdminFormEnhancer className="work-editor about-editor" action={path} encType="multipart/form-data">
        <input type="hidden" name="revision" value={config.revision} />
        <label className="toggle"><input type="checkbox" name="visible" defaultChecked={config.visible} />Show on homepage</label>
        <label>Section heading<input name="heading" required maxLength={80} defaultValue={config.heading} /></label>
        <label>Biography<textarea name="bio" rows={8} required maxLength={4000} defaultValue={config.bio.join('\n\n')} /></label>
        <small>Leave a blank line between paragraphs.</small>

        <div className="work-group">
          <h3>Portrait and location</h3>
          <Upload name="portrait" label="Replace portrait" current={<img {...config.portrait} alt={config.alt} />} />
          <small>Choose a vertical JPEG, PNG or WebP under 4 MB. The photo is cropped from the top.</small>
          {config.portrait.src !== originalPortrait.src && (
            <div className="work-choices">
              <label><input type="checkbox" name="restore" />Restore original portrait</label>
            </div>
          )}
          <label>Image description<input name="alt" required maxLength={160} defaultValue={config.alt} /></label>
          <div className="work-pair">
            <label>Location<input name="location" maxLength={80} defaultValue={config.location} /></label>
            <label>Time zone
              <select name="timeZone" defaultValue={config.timeZone}>
                <option value="">Hide clock</option>
                <option value="UTC">UTC</option>
                {Intl.supportedValuesOf('timeZone').map(zone => <option key={zone} value={zone}>{zone.replaceAll('_', ' ')}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="work-group">
          <h3>Tools</h3>
          <label>Tools heading<input name="toolsHeading" maxLength={80} defaultValue={config.toolsHeading} /></label>
          <label>Tools in display order<textarea name="tools" rows={3} maxLength={900} defaultValue={config.tools.join(', ')} /></label>
          <small>Separate tools with commas or line breaks. Leave blank to hide the list.</small>
        </div>

        <div className="work-group">
          <h3>LinkedIn</h3>
          <label>Profile URL<input type="url" name="linkedinUrl" maxLength={500} defaultValue={config.linkedinUrl} /></label>
          <small>Leave blank to hide this link. The footer link is separate.</small>
          <label>Link text<input name="linkedinLabel" maxLength={60} defaultValue={config.linkedinLabel} /></label>
        </div>
        <FormError />
        <div className="row">
          <button className="button primary">Save changes</button>
          {config.visible && <a className="reply" href="/#about" target="_blank" rel="noopener">View section ↗</a>}
        </div>
      </AdminFormEnhancer>
    </AdminShell>
  );
}
