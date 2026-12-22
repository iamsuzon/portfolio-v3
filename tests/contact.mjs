import assert from 'node:assert/strict';
import { db,settings } from './database.mjs';
import { readFileSync } from 'node:fs';
import {ownerEmail,signedIn} from './auth-fixture.mjs';
import worker from '../dist/server/index.js';

const env = {...settings,INBOX_OWNER_EMAIL:ownerEmail};
const origin = 'https://site.example';
const request = (path, init={}, bindings=env)=>worker.fetch(new Request(origin+path,init), bindings);
const owner = await signedIn(request,origin);
const lead = {
  requestId:crypto.randomUUID(),name:'Sam <strong>Test</strong>',email:'sam+hello@example.com',
  topic:'Technical leadership',message:'Launch in July.\n<script>alert(1)</script> مرحبًا'
};
const submit = (changes={}, headers={}, bindings=env)=>request('/api/contact',{
  method:'POST', headers:{'Content-Type':'application/json',origin,...headers},body:JSON.stringify({...lead,...changes})
}, bindings);
const count=async()=>Number((await db.query('SELECT COUNT(*) AS n FROM devsuzon.inquiries')).rows[0].n);
for(const path of ['/', '/index', '/work', '/matjar-online.html','/forma','/app.js','/style.css','/assets/computer.webp']){
  const response=await request(path);
  assert.equal(response.status,200,path);
  const name=path==='/'?'index.html':path.slice(1)+(path.includes('.')?'':'.html');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), readFileSync('public/'+name));
}
for(const path of ['/server/index.js','/api/contact','/drizzle/0000_inquiries.sql','/.openai/hosting.json','/inbox','/inbox/gmail']){
  assert.equal((await request(path)).status,404);
}
for(const invalid of [{name:' '},{name:'a'.repeat(81)},{message:'\n'},{message:'x'.repeat(1101)},{email:'invalid'},{topic:'Invalid'},{email:'a@b.c\nBCC:test'},{message:[]}]){
  assert.equal((await submit(invalid)).status,400);
}
assert.equal((await submit({message:'x'.repeat(50000)})).status,413);
assert.equal((await submit({},{origin:'https://other.example'})).status,403);
assert.equal((await submit({}, {}, {})).status,503);
assert.equal(await count(),0);
assert.equal((await submit()).status,201);
assert.equal((await (await submit()).json()).ok,true);
assert.equal(await count(),1);
assert.equal((await db.query('SELECT message FROM devsuzon.inquiries')).rows[0].message, lead.message);
assert.equal((await request('/admin')).status,303);
const inbox=await request('/admin',{headers:owner});
assert.equal(inbox.status,200);
assert.match(inbox.headers.get('cache-control'),/no-store/);
const html=await inbox.text();
assert(!html.includes('<script>'));
assert(html.includes('Sam &lt;strong&gt;Test&lt;/strong&gt;'));
assert(html.includes('sam+hello@example.com'));
for(let i=0;i<4;i++)assert.equal((await submit({requestId:crypto.randomUUID()})).status,201);
assert.equal((await submit({requestId:crypto.randomUUID()})).status,429);
assert.equal((await submit()).status,201);
assert.equal(await count(),5);
const form=new URLSearchParams({...lead,requestId:'',email:'different@example.org'});
const plain=await request('/api/contact',{method:'POST',body:form});
assert.equal(plain.status,201);
assert.match(await plain.text(),/Message sent/);
for(let i=0;i<20;i++)await submit({requestId:crypto.randomUUID(),email:'sender'+i+'@example.com'});
const latest=await (await request('/admin',{headers:owner})).text();
assert(latest.includes('/admin?before=7'));
const older=await (await request('/admin?before=7',{headers:owner})).text();
assert.equal(older.match(/<article>/g).length,6);

for(const path of ['/inbox','/inbox/gmail','/inbox/','/inbox/gmail/']){
  for(const method of ['GET','POST']) assert.equal((await request(path,{method,headers:owner})).status,404);
}
const config = {
  enabled:'on',title:'Something <b>new</b>',label:'Reach out',intro:'Say hello & share your idea.',
  placeholder:'Tell us "everything"',confirmation:'Thanks for writing!',limit:'100',topics:'Special\nOther service'
};
const save = (values,headers=owner,from=origin)=>request('/admin/form',{
  method:'POST',headers:{...headers,origin:from},body:new URLSearchParams(values)
});
assert.equal((await save(config,owner,'https://other.example')).status,403);
assert.equal((await save(config,{})).status,401);
for(const invalid of [{topics:''},{topics:'A'.repeat(61)},{limit:99},{limit:2501},{limit:'abc'},{label:' '}]) {
  assert.equal((await save({...config,...invalid})).status,400);
}
assert.equal((await save(config)).status,303);
assert.match(await (await request('/admin/form',{headers:owner})).text(),/value="Reach out"/);
for(const path of ['/','/index','/index.html']){
  const publicPage = await (await request(path)).text();
  for(const expected of ['Something &lt;b&gt;new&lt;/b&gt;','Say hello &amp; share your idea.',
      'maxlength="100" placeholder="Tell us &quot;everything&quot;"','<span>Reach out</span>',
      '<option>Special</option><option>Other service</option>','Thanks for writing!']){
    assert(publicPage.includes(expected),expected);
  }
}
const fresh = {requestId:crypto.randomUUID(),email:'new@example.org'};
assert.equal((await submit(fresh)).status,400);
fresh.topic='Special';
assert.equal((await submit({...fresh,message:'x'.repeat(101)})).status,400);
const success=await submit(fresh);
assert.equal(success.status,201);
assert.equal((await success.json()).message,config.confirmation);
delete config.enabled;
assert.equal((await save(config)).status,303);
assert.match(await (await request('/')).text(),/id="brief-fields" hidden disabled/);
assert.equal((await submit({...fresh,requestId:crypto.randomUUID()})).status,403);
assert.equal(await count(),27);
console.log('Passed Worker, PostgreSQL, owner access, retirement of old routes, pagination, escaping, form editing, pausing, validation, deduplication and limits.');
await db.close();
