// Only this site's signed-in owner can pair a Google Apps Script deployment.
const deploymentPattern = /^https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]{20,200})\/exec$/;
const utf8 = new TextEncoder();
async function signGoogle(key, message) {
  const secret = await crypto.subtle.importKey('raw', utf8.encode(key), {name:'HMAC', hash:'SHA-256'}, false, ['sign']);
  const bytes = await crypto.subtle.sign('HMAC', secret, utf8.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

// The root secret stays in Sites. Only the key scoped to this recipient goes into Script Properties.
function pairingKey(env) {
  return signGoogle(env.GMAIL_SIGNING_SECRET, 'devsuzon-mail-v1:' + env.INBOX_OWNER_EMAIL.toLowerCase());
}

async function googleDelivery(env, deployment, data) {
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(deployment)) return false;
  const key = await pairingKey(env);
  const payload = JSON.stringify({...data, time:Date.now()});
  const signature = await signGoogle(key, payload);
  const expected = await signGoogle(key, 'accepted:' + signature);
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 11000);
    try {
      let response = await fetch('https://script.google.com/macros/s/'+deployment+'/exec', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({payload,signature}), redirect:'manual', signal:controller.signal
      });
      // Google's ContentService redirects to a single-use URL. Never replay the POST there.
      if ([302,303].includes(response.status)) {
        const target = new URL(response.headers.get('location'));
        if (target.origin !== 'https://script.googleusercontent.com') return false;
        response = await fetch(target, {redirect:'error',signal:controller.signal});
      }
      if (response.ok) {
        const result = await response.json();
        return result.ok === true && result.receipt === expected;
      }
      if (response.status !== 429 && response.status < 500) return false;
    } catch {
      // Retry a transient failure with the same message ID. Apps Script deduplicates it.
    } finally {
      clearTimeout(timer);
    }
    if (!attempt) await new Promise(resolve => setTimeout(resolve, 600));
  }
  return false;
}

async function googleConfig(env) {
  if (!env.GMAIL_SIGNING_SECRET || !env.INBOX_OWNER_EMAIL) return null;
  const {value} = await database(env,'read',{key:'google'});
  return value?.owner === env.INBOX_OWNER_EMAIL ? value : null;
}

async function notifyOwner(env, inquiry) {
  const config = await googleConfig(env);
  if (!config?.deployment || config.paused) return;
  const accepted = await googleDelivery(env, config.deployment, inquiry);
  await database(env,'notification',{id:inquiry.id,status:accepted?'accepted':'unconfirmed'});
}

async function gmailSettings(request, env, url) {
  const path='/admin/google';
  if (!env.GMAIL_SIGNING_SECRET) return adminPage(path,'<p>The signing secret is missing.</p>',503);
  const config = await googleConfig(env);
  const connected = !!config?.deployment;
  if (request.method === 'POST') {
    const form = new URLSearchParams(await request.text());
    const action = form.get('action');
    if (connected && ['disconnect','pause','resume'].includes(action)) {
      const value = action==='disconnect'?null:{...config,paused:action==='pause'};
      await database(env,'save',{key:'google',value});
      return redirectAdmin(path);
    }
    const deployment = action==='test' ? config?.deployment : deploymentPattern.exec(form.get('deployment')?.trim() || '')?.[1];
    if (!deployment || !await googleDelivery(env, deployment, {test:true,id:crypto.randomUUID()})) {
      return adminPage(path,`<p class="alert">Connection unconfirmed. Check your web app URL, PORTFOLIO_KEY and Google authorization. Your current settings haven’t changed.</p>
        <a href="/admin/google" class="button">Review setup</a>`,422);
    }
    if (action!=='test') await database(env,'save',{key:'google',value:{owner:env.INBOX_OWNER_EMAIL,deployment}});
    return redirectAdmin(path+'?tested=1');
  }
  const script = appsScript.replace('__OWNER_EMAIL__', JSON.stringify(env.INBOX_OWNER_EMAIL));
  const key = await pairingKey(env);
  return adminPage(path,`
    ${url.searchParams.has('tested')?'<p class="notice" role="status">Google accepted your test email.</p>':''}
    <form method="post" action="/admin/google">
      <h3>${connected?(config.paused?'Notifications paused':'Notifications on'):'Connect Gmail'}</h3>
      <p>Send new inquiries to ${escapeHTML(env.INBOX_OWNER_EMAIL)}. Replies go to the visitor.</p>
      ${connected?`<div class="row">
        <button class="button primary" name="action" value="${config.paused?'resume':'pause'}">${config.paused?'Resume':'Pause'} notifications</button>
        <button class="button" name="action" value="test">Send test</button></div>
        <button class="disconnect" name="action" value="disconnect">Disconnect Google</button>`:''}
    </form>
    <details class="setup" ${connected?'':'open'}>
      <summary>${connected?'Replace Google deployment':'Set up Google Apps Script'}</summary>
      <h3>1. Create a Google Apps Script</h3>
      <p>Sign in to Google as ${escapeHTML(env.INBOX_OWNER_EMAIL)}. Open a <a class="reply" target="_blank" rel="noopener noreferrer" href="https://script.google.com/home/projects/create">new Apps Script project</a>. Replace everything in Code.gs with the code below and save.</p>
      <label for="script-code">Google Apps Script</label>
      <textarea id="script-code" rows="9" readonly spellcheck="false" wrap="off">${escapeHTML(script)}</textarea>
      <button type="button" class="button" data-copy="script-code" hidden>Copy script</button>
      <h3>2. Add the private key</h3>
      <p>In Project Settings, go to Script Properties and add a property named <code>PORTFOLIO_KEY</code>. Paste the value below and save. Keep this key private.</p>
      <label for="script-key">Private key</label>
      <input id="script-key" type="password" readonly autocomplete="off" value="${escapeHTML(key)}">
      <button type="button" class="button" data-copy="script-key" hidden>Copy private key</button>
      <h3>3. Deploy and authorize</h3>
      <p>Choose <b>Deploy → New deployment → Web app</b>. Set <b>Execute as</b> to <b>Me</b> and <b>Who has access</b> to <b>Anyone</b>. Deploy and authorize sending email. The script verifies the portfolio’s signature before sending to your fixed address.</p>
      <form method="post" action="/admin/google">
        <h3>4. Connect your web app</h3>
        <label for="deployment">Google web app URL</label>
        <input required type="url" id="deployment" name="deployment" maxlength="300" placeholder="https://script.google.com/macros/s/…/exec">
        <p>We’ll send a test email first. Forwarding starts once Google confirms the send.</p>
        <button class="button primary">Connect and send test</button>
      </form>
    </details>`);
}
