import type { GoogleConfig } from '@/lib/server/google';
import { AdminFormEnhancer, FormError } from './AdminFormEnhancer';
import { CopyButton } from './CopyButton';

interface Props {
  email: string; script: string; pairingKey: string; config: GoogleConfig | null;
  tested?: boolean; disabled?: boolean;
}

export function GoogleView({ email, script, pairingKey, config, tested, disabled }: Props) {
  const connected = !!config?.deployment;
  return (
    <>
      {disabled && <p className="notice">Email delivery is turned off in this environment.</p>}
      {tested && <p className="notice" role="status">Google accepted your test email.</p>}
      <AdminFormEnhancer action="/admin/google">
        <FormError />
        <h3>{connected ? (config.paused ? 'Notifications paused' : 'Notifications on') : 'Connect Gmail'}</h3>
        <p>Send new inquiries to {email}. Replies go to the visitor.</p>
        {connected && (
          <>
            <div className="row">
              <button className="button primary" name="action" value={config.paused ? 'resume' : 'pause'}>{config.paused ? 'Resume' : 'Pause'} notifications</button>
              <button className="button" name="action" value="test">Send test</button>
            </div>
            <button className="disconnect" name="action" value="disconnect">Disconnect Google</button>
          </>
        )}
      </AdminFormEnhancer>
      <details className="setup" open={!connected}>
        <summary>{connected ? 'Replace Google deployment' : 'Set up Google Apps Script'}</summary>
        <h3>1. Create a Google Apps Script</h3>
        <p>Sign in to Google as {email}. Open a <a className="reply" target="_blank" rel="noopener noreferrer" href="https://script.google.com/home/projects/create">new Apps Script project</a>. Replace everything in Code.gs with the code below and save.</p>
        <label htmlFor="script-code">Google Apps Script</label>
        <textarea id="script-code" rows={9} readOnly spellCheck={false} wrap="off" defaultValue={script} />
        <CopyButton target="script-code" label="Copy script" />
        <h3>2. Add the private key</h3>
        <p>In Project Settings, go to Script Properties and add a property named <code>PORTFOLIO_KEY</code>. Paste the value below and save. Keep this key private.</p>
        <label htmlFor="script-key">Private key</label>
        <input id="script-key" type="password" readOnly autoComplete="off" defaultValue={pairingKey} />
        <CopyButton target="script-key" label="Copy private key" />
        <h3>3. Deploy and authorize</h3>
        <p>Choose <b>Deploy → New deployment → Web app</b>. Set <b>Execute as</b> to <b>Me</b> and <b>Who has access</b> to <b>Anyone</b>. Deploy and authorize sending email. The script verifies the portfolio’s signature before sending to your fixed address.</p>
        <AdminFormEnhancer action="/admin/google">
          <FormError />
          <h3>4. Connect your web app</h3>
          <label htmlFor="deployment">Google web app URL</label>
          <input required type="url" id="deployment" name="deployment" maxLength={300} placeholder="https://script.google.com/macros/s/…/exec" />
          <p>We’ll send a test email first. Forwarding starts once Google confirms the send.</p>
          <button className="button primary">Connect and send test</button>
        </AdminFormEnhancer>
      </details>
    </>
  );
}
