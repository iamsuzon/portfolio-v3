import { Fragment } from 'react';
import type { FormConfig } from '@/data/form-config-type';
import { formFields } from '@/lib/server/form-config';
import { AdminFormEnhancer, FormError } from './AdminFormEnhancer';

export function FormSettingsView({ config, saved }: { config: FormConfig; saved?: boolean }) {
  return (
    <>
      {saved && <p className="notice" role="status">Your changes are live.</p>}
      <AdminFormEnhancer action="/admin/form">
        <FormError />
        <label className="toggle"><input type="checkbox" name="enabled" defaultChecked={config.enabled} /> Accept new inquiries</label>
        {formFields.map(([key, label, max]) => (
          <Fragment key={key}>
            <label htmlFor={key}>{label}</label>
            <input id={key} name={key} required maxLength={max} defaultValue={config[key]} />
          </Fragment>
        ))}
        <label htmlFor="topics">Topics, one per line</label>
        <textarea required name="topics" id="topics" rows={5} maxLength={800} defaultValue={config.topics.join('\n')} />
        <small>Use up to 12 topics, each up to 60 characters.</small>
        <label htmlFor="limit">Maximum message length (100–2,500 characters)</label>
        <input id="limit" type="number" required min="100" max="2500" name="limit" defaultValue={config.limit} />
        <div className="row">
          <button className="button primary">Save changes</button>
          <a className="reply" href="/#contact" target="_blank" rel="noopener">View contact form</a>
        </div>
      </AdminFormEnhancer>
    </>
  );
}
