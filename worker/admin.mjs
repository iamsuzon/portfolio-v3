async function database(env, operation, args = {}) {
  const url = env.SUPABASE_URL;
  if (!url || !env.SUPABASE_PUBLISHABLE_KEY || !env.SUPABASE_WORKER_KEY) throw new Error('Missing database settings');
  const response = await fetch(url+'/rest/v1/rpc/devsuzon_api', {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(6000),
    headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'x-portfolio-key':env.SUPABASE_WORKER_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({operation,args})
  });
  if (!response.ok) throw new Error('Database unavailable');
  return response.json();
}
const formDefaults = {
  enabled:true, title:'Start a conversation', label:'Send message',
  intro:'Tell me what you have in mind. I usually reply within one or two days.',
  placeholder:'What are you building, and when do you want to launch?',
  confirmation:'Thanks for reaching out. I usually reply by email within one or two days.',
  topics:['Full-stack development','Technical leadership','Fractional CTO','Something else'],
  limit:1100
};
async function formConfig(env) {
  const {value} = await database(env,'read',{key:'form'});
  return {...formDefaults,...value};
}
function homepage(html, config) {
  const text = key => escapeHTML(config[key]);
  // The checked-in page remains a usable template without runtime data.
  return html.replace(/(<p id="contact-intro">).*?(<\/p>)/,(_,a,b)=>a+text('intro')+b)
    .replace(/(<fieldset id="brief-fields">\s*<h3>).*?(<\/h3>)/,(_,a,b)=>a+text('title')+b)
    .replace(/(<select id="topic" name="topic">).*?(<\/select>)/,(_,a,b)=>a+config.topics.map(topic=>`<option>${escapeHTML(topic)}</option>`).join('')+b)
    .replace(/(<textarea required id="message"[^>]*?)maxlength="\d+" placeholder="[^"]*"/,(_,a)=>a+`maxlength="${config.limit}" placeholder="${text('placeholder')}"`)
    .replace('<span>Send message</span>',()=>`<span>${text('label')}</span>`)
    .replace(/<p id="sent-note">.*?<\/p>/,()=>`<p id="sent-note">${text('confirmation')}</p>`)
    .replace('<fieldset id="brief-fields">',()=>config.enabled ? '<fieldset id="brief-fields">' :
      '<div><h3>Inquiries paused</h3><p>Please contact me by email or WhatsApp.</p></div><fieldset id="brief-fields" hidden disabled>');
}

const adminSections = [
  ['/admin','Inquiries','M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5'],
  ['/admin/form','Contact form','M5 3h14v18H5z M9 8h6M9 12h6M9 16h3'],
  ['/admin/google','Google notifications','M3 5h18v14H3z M3 6l9 7 9-7']
];
function adminPage(path,content,status=200) {
  const title = adminSections.find(([href])=>href===path)[1];
  const links = adminSections.map(([href,name,icon])=>`<a href="${href}"${href===path?' aria-current="page"':''}>
    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${name}</a>`).join('');
  return page(title,`<div class="admin-layout"><aside>
    ${logoLink}
    <div class="admin-links" role="navigation" aria-label="Administration">${links}</div>
    <form class="logout" method="post" action="/admin/logout"><button>Sign out</button></form>
    <a class="return" href="/">View portfolio</a>
  </aside><section class="admin-body">
    <div class="admin-kicker">Portfolio admin</div><h1>${title}<span>.</span></h1>
    ${content}</section></div>`,status,true);
}
function redirectAdmin(path) {
  return new Response(null,{status:303,headers:{...noStore,Location:path}});
}

async function adminForm(request,env,url) {
  const specs = [
    ['title','Form heading',60],['label','Send button text',24],
    ['intro','Introduction',220],['placeholder','Project details placeholder',160],
    ['confirmation','Success message',220]
  ];
  let config = await formConfig(env);
  let error = false;
  if (request.method === 'POST') {
    const input = new URLSearchParams(await request.text());
    config = {enabled:input.has('enabled'),limit:Number(input.get('limit')),
      topics:[...new Set((input.get('topics')||'').split(/\r?\n/).map(t=>t.trim()).filter(Boolean))]};
    for(const [key,,max] of specs) {
      config[key] = (input.get(key)||'').trim();
      if (!config[key] || config[key].length>max || /[\x00-\x1f]/.test(config[key])) error=true;
    }
    if (!Number.isInteger(config.limit) || config.limit<100 || config.limit>2500 ||
        !config.topics.length || config.topics.length>12 || config.topics.some(t=>t.length>60 || /[\x00-\x1f]/.test(t))) error=true;
    if (!error) {
      await database(env,'save',{key:'form',value:config});
      return redirectAdmin('/admin/form?saved=1');
    }
  }
  const controls=specs.map(([key,label,max])=>`<label for="${key}">${label}</label>
    <input id="${key}" name="${key}" required maxlength="${max}" value="${escapeHTML(config[key])}">`).join('');
  return adminPage('/admin/form',`
    ${error?'<p class="alert" role="alert">Check the text fields, topic lengths and character limit.</p>':
      url.searchParams.has('saved')?'<p class="notice" role="status">Your changes are live.</p>':''}
    <form method="post" action="/admin/form">
      <label class="toggle"><input type="checkbox" name="enabled"${config.enabled?' checked':''}> Accept new inquiries</label>
      ${controls}
      <label for="topics">Topics, one per line</label>
      <textarea required name="topics" id="topics" rows="5" maxlength="800">${escapeHTML(config.topics.join('\n'))}</textarea>
      <small>Use up to 12 topics, each up to 60 characters.</small>
      <label for="limit">Maximum message length (100–2,500 characters)</label>
      <input id="limit" type="number" required min="100" max="2500" name="limit" value="${config.limit}">
      <div class="row"><button class="button primary">Save changes</button>
        <a class="reply" href="/#contact" target="_blank" rel="noopener">View contact form</a></div>
    </form>`,error?400:200);
}

async function admin(request,env,url) {
  const path=url.pathname;
  const known = path===authPath || path===logoutPath || adminSections.some(([href])=>href===path);
  if (!known || !env.INBOX_OWNER_EMAIL) {
    return new Response('Not found',{status:404,headers:noStore});
  }
  if(request.method==='POST'){
    if(path==='/admin' || request.headers.get('origin')!==url.origin ||
        !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded') ||
        Number(request.headers.get('content-length'))>24576) return new Response('Forbidden',{status:403,headers:noStore});
  } else if (request.method!=='GET') return new Response('Method not allowed',{status:405,headers:noStore});
  try {
    const authResponse=await adminAuth(request,env,url);
    if (authResponse) return authResponse;
  } catch {
    return page('Sign-in unavailable',`<div class="auth-wrap">${logoLink}<div class="auth-form">
      <h1>Sign-in unavailable</h1><p>We couldn’t verify your session. Please try again.</p>
      <a href="/admin/login" class="button primary">Try again</a></div></div>`,503,true);
  }
  try {
    if (path==='/admin/form') return await adminForm(request,env,url);
    if (path==='/admin/google') return await gmailSettings(request,env,url);
    const cursor=Number(url.searchParams.get('before'));
    const before=Number.isSafeInteger(cursor)&&cursor>0?cursor:null;
    const [{results,count},form,google]=await Promise.all([
      database(env,'list',{before}),formConfig(env),googleConfig(env)
    ]);
    const dates=new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dhaka'});
    const items=results.slice(0,20).map(row=>`<article>
      <div class="inbox-meta"><strong>${escapeHTML(row.topic)}</strong>
      <time>${dates.format(row.received_at*1000)} · Dhaka</time></div>
      <h3>${escapeHTML(row.name)}</h3>
      <a class="reply" href="mailto:${encodeURIComponent(row.email).replace('%40','@')}?subject=${encodeURIComponent('Re: '+row.topic)}">${escapeHTML(row.email)}</a>
      <p>${escapeHTML(row.message)}</p>
      ${row.notification?'<small>'+(row.notification==='accepted'?'Google accepted the email.':'Email delivery unconfirmed. Your message is saved here.')+'</small>':''}
      </article>`).join('');
    const older=results.length>20?`<a class="button" href="/admin?before=${results[19].id}">Older messages</a>`:'';
    return adminPage(path,`<div class="admin-stats">
      <div>Messages<strong>${count}</strong></div>
      <a href="/admin/form">Contact form<strong>${form.enabled?'Open':'Paused'}</strong></a>
      <a href="/admin/google">Gmail<strong>${google?.deployment&&!google.paused?'On':'Off'}</strong></a>
      </div>${items||'<p>No messages yet.</p>'}<div class="row">${before?'<a class="button" href="/admin">Latest messages</a>':''}${older}</div>`);
  } catch {
    return adminPage(path,'<p role="alert">Couldn’t reach the service. Please try again.</p>',503);
  }
}
