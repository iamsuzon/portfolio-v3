// Exercise the built Worker together with the exact Apps Script shown to the signed-in owner.
// No network access or live messages are needed.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { db,settings } from './database.mjs';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {ownerEmail,service,signedIn} from './auth-fixture.mjs';
import worker from '../dist/server/index.js';

const env = {...settings,INBOX_OWNER_EMAIL:ownerEmail,GMAIL_SIGNING_SECRET:crypto.randomUUID()};
const origin = 'https://example.org';
const jobs = [];
const call = (path, init={})=>worker.fetch(new Request(origin+path,init),env,{waitUntil(promise){jobs.push(promise);}});
const owner = await signedIn(call,origin);
const guest = {};
const flush = async()=>{await Promise.all(jobs.splice(0));};
const url = 'https://script.google.com/macros/s/'+'abcde_1-'.repeat(5)+'/exec';
const setup = (options={deployment:url},who=owner,from=origin)=>call('/admin/google',{
  method:'POST',headers:{...who,origin:from},body:new URLSearchParams(options)
});
const lead = {requestId:crypto.randomUUID(),name:'Test বাংলা',topic:'Technical leadership',
              message:'Line 1\nLine 2 <b>Hello</b> 👋',email:'client+test@example.org',to:'wrong@example.com'};
const submit=(fields={})=>call('/api/contact',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify({...lead,...fields})});
let calls=0,mode='ok',receipt,lastEnvelope;
const sent=[],cache=new Map();
let runScript;
globalThis.fetch=async (target,opts)=>{
  if(String(target).startsWith(settings.SUPABASE_URL)) return service(target,opts);
  calls++;
  if(String(target)==='https://script.googleusercontent.com/macros/echo?token=123'){
    assert(!opts.body);
    if(mode==='lost'){mode='ok';throw Error('lost reply');}
    return new Response(receipt);
  }
  assert.equal(target,url);
  assert.equal(opts.redirect,'manual');
  if(mode==='reject')return new Response('',{status:403});
  if(mode==='forged')return Response.json({ok:true,receipt:'not a signed receipt'});
  if(mode==='redirect')return Response.redirect('https://elsewhere.example.org',302);
  lastEnvelope=JSON.parse(opts.body);
  receipt=runScript({postData:{contents:opts.body}}).content;
  return Response.redirect('https://script.googleusercontent.com/macros/echo?token=123',302);
};
assert.equal((await call('/admin/google',{headers:guest})).status,303);
assert.equal((await setup(undefined,guest)).status,401);
assert.equal((await setup(undefined,owner,'https://elsewhere.example.org')).status,403);
assert.equal((await setup({deployment:url.replace('google.com','google.com.example')})).status,422);
assert.equal((await submit({requestId:crypto.randomUUID()})).status,201);
await flush();
assert.equal(calls,0);
const response=await call('/admin/google',{headers:owner});
assert.match(response.headers.get('cache-control'),/no-store/);
assert.equal(response.headers.get('referrer-policy'),'same-origin');
assert.match(response.headers.get('content-security-policy'),/form-action 'self'/);
const html=await response.text();
assert(!html.includes(env.GMAIL_SIGNING_SECRET));
const key=html.match(/id="script-key"[^>]*value="([^"]+)"/)[1];
const decoded=html.match(/<textarea[^>]+>([\s\S]*?)<\/textarea>/)[1]
  .replaceAll('&gt;','>').replaceAll('&lt;','<').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&');
assert.equal(decoded,readFileSync('google/Code.gs','utf8').replace('__OWNER_EMAIL__',JSON.stringify(env.INBOX_OWNER_EMAIL)));
runScript=runInNewContext(decoded+'\ndoPost',{
  ContentService:{MimeType:{JSON:'json'},createTextOutput:content=>({content,setMimeType(){return this;}})},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k==='PORTFOLIO_KEY'?key:null})},
  Utilities:{Charset:{UTF_8:'UTF-8'},computeHmacSha256Signature:(text,secret)=>createHmac('sha256',secret).update(text).digest(),base64Encode:b=>b.toString('base64')},
  MailApp:{sendEmail:mail=>sent.push(mail)},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v)})}
});
for(mode of ['reject','redirect','forged'])assert.equal((await setup()).status,422);
assert.equal(Number((await db.query('SELECT count(*) AS n FROM devsuzon.settings WHERE key=\'google\'')).rows[0].n),0);
mode='ok';
assert.equal((await setup()).status,303);
assert.equal(sent.length,1);
assert.equal(sent[0].to,env.INBOX_OWNER_EMAIL);
assert.match(sent[0].subject,/connected/);
assert.equal((await submit()).status,201);
await flush();
assert.equal(sent.length,2);assert.equal(sent[1].to,env.INBOX_OWNER_EMAIL);
assert.equal(sent[1].replyTo,lead.email);assert(sent[1].body.includes(lead.name));assert(sent[1].body.includes(lead.message));assert(sent[1].subject.includes(lead.topic));
assert.equal((await submit()).status,201);await flush();assert.equal(sent.length,2);
const fake={...lastEnvelope,payload:lastEnvelope.payload.replace('Line 1','Not authorized')};
assert.equal(JSON.parse(runScript({postData:{contents:JSON.stringify(fake)}}).content).ok,false);
assert.equal(sent.length,2);
mode='lost';
assert.equal((await submit({requestId:crypto.randomUUID()})).status,201);await flush();
assert.equal(sent.length,3);
mode='reject';
assert.equal((await submit({requestId:crypto.randomUUID()})).status,201);await flush();
assert.equal(sent.length,3);
assert.deepEqual((await db.query('SELECT notification FROM devsuzon.inquiries ORDER BY id')).rows.map(r=>r.notification),[null,'accepted','accepted','unconfirmed']);
const inbox=await (await call('/admin',{headers:owner})).text();
assert.match(inbox,/Email delivery unconfirmed/);assert.match(inbox,/Gmail<strong>On/);
mode='ok';
const beforePause=calls;
assert.equal((await setup({action:'pause'},guest)).status,401);
assert.equal((await setup({action:'pause'})).status,303);
assert.match(await (await call('/admin/google',{headers:owner})).text(),/Notifications paused/);
assert.equal((await submit({requestId:crypto.randomUUID(),email:'paused@example.org'})).status,201);
await flush();
assert.equal(beforePause,calls);
assert.equal((await setup({action:'resume'})).status,303);
assert.match(await (await call('/admin/google',{headers:owner})).text(),/Notifications on/);
assert.equal((await setup({action:'test'})).status,303);
assert.equal(sent.length,4);
assert.equal((await submit({requestId:crypto.randomUUID(),email:'resumed@example.org'})).status,201);
await flush();
assert.equal(sent.length,5);
assert.equal((await setup({action:'disconnect'})).status,303);
const previous=calls;
assert.equal((await submit({requestId:crypto.randomUUID()})).status,201);await flush();
assert.equal(calls,previous);
console.log('Passed: private pairing, send test, Google redirects, authenticated receipts, fixed recipient, reply address, retries, failure isolation, duplicate prevention pause, resume and disconnect.');
await db.close();
