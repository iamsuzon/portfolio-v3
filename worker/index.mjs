// scripts/build-site.mjs supplies the static file table.
const noStore = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'};
const escapeHTML = value => String(value).replace(/[&<>"']/g, ch => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[ch]);

function page(title, content, status = 200, setup = false) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow"><title>${title} — DevSuzon</title>
    <link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/style.css"></head>
    <body>${setup ? '<script src="/gmail-setup.js" defer></script>' : ''}<main class="wrap inbox${setup?' admin':''}">${setup?'':'<a class="logo" href="/">DevSuzon</a><h1>'+escapeHTML(title)+'</h1>'}${content}</main></body></html>`, {status, headers:{
      ...noStore, 'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy':"default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; " +
        (setup ? "form-action 'self'; script-src 'self'" : "form-action 'none'"),
      'Referrer-Policy':setup ? 'same-origin' : 'no-referrer'
    }});
}

async function contact(request, env, url, ctx) {
  const type = request.headers.get('content-type')?.split(';')[0].toLowerCase();
  const json = type === 'application/json';
  function respond(status, message) {
    const ok = status < 300;
    if (json) return Response.json({ok,message},{status,headers:noStore});
    return page(ok ? 'Message sent' : 'Message not sent',
      `<p>${message}</p><a class="button" href="/#contact">Back to portfolio</a>`, status);
  }
  if (!json && type !== 'application/x-www-form-urlencoded') return respond(415,'Unsupported format.');
  const origin = request.headers.get('origin');
  if ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site')
    return respond(403,'Please submit from the portfolio.');
  if (!request.body) return respond(400,'Enter your contact details and message.');
  let data;
  try {
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let total = 0, body = '';
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      total += value.length;
      if (total > 49152) {
        await reader.cancel();
        return respond(413,'Please shorten your message.');
      }
      body += decoder.decode(value,{stream:true});
    }
    body += decoder.decode();
    data = json ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
  } catch {
    return respond(400,'Check the form and try again.');
  }
  let config;
  try { config = await formConfig(env); }
  catch { return respond(503,'Couldn’t load the form. Please try again.'); }
  if (!config.enabled) return respond(403,'Inquiries are paused. Please contact me by email.');
  const field = key => typeof data?.[key] === 'string' ? data[key].trim() : '';
  const name = field('name'), email = field('email'), topic = field('topic'), message = field('message');
  const id = field('requestId') || crypto.randomUUID();
  if (!name || name.length > 80 || /[\x00-\x1f]/.test(name) ||
      email.length > 254 || !/^[^\s@<>,;\x00-\x1f]+@[^\s@<>,;\x00-\x1f]+\.[^\s@<>,;\x00-\x1f]+$/.test(email) ||
      !config.topics.includes(topic) || !message || message.length > config.limit || message.includes('\0') ||
      !/^[a-f0-9-]{36}$/i.test(id)) {
    return respond(400,'Check your name, email and project details.');
  }
  try {
    const result = await database(env,'submit',{request_id:id,name,email,topic,message});
    if (result.limited) return respond(429,'Please wait a few minutes before sending another message.');
    if (!result.id && !result.duplicate) throw new Error('Submission not confirmed');
    if (result.id && env.GMAIL_SIGNING_SECRET && env.INBOX_OWNER_EMAIL) {
      // Only a new, committed row triggers email. Delivery never controls the visitor response.
      const job = notifyOwner(env, {id:String(result.id),name,email,topic,message})
        .catch(() => console.error('Unable to process the inquiry notification.'));
      if (ctx?.waitUntil) ctx.waitUntil(job);
      else await job;
    }
    return respond(201,escapeHTML(config.confirmation));
  } catch {
    return respond(503,'I couldn’t confirm your message. Please try again.');
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === '/api/contact' && request.method === 'POST') return contact(request, env, url, ctx);
    if (path === '/admin' || path.startsWith('/admin/')) return admin(request, env, url);
    if (path === '/inbox' || path.startsWith('/inbox/')) return new Response('Not found',{status:404,headers:noStore});
    if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
    const key = path === '/' ? '/index.html' : path;
    const file = files[key] || files[key+'.html'];
    if (!file) return new Response('Not found',{status:404});
    const [type,binary,data] = file;
    if (file === files['/index.html']) {
      // Keep the portfolio readable if the database is temporarily unreachable.
      let config;
      try { config = await formConfig(env); }
      catch { config = {...formDefaults,enabled:false}; }
      return new Response(request.method==='HEAD'?null:homepage(data,config),{headers:{...noStore,'Content-Type':type}});
    }
    const bytes = binary ? Uint8Array.from(atob(data), ch=>ch.charCodeAt(0)) : data;
    return new Response(request.method === 'HEAD' ? null : bytes, {headers:{
      'Content-Type':type,'X-Content-Type-Options':'nosniff',
      'Cache-Control':key.startsWith('/assets/') ? 'private, max-age=86400' : 'no-cache'
    }});
  }
};
