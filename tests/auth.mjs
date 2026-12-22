import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {db,settings} from './database.mjs';
import {auth,credentials,ownerEmail,formRequest} from './auth-fixture.mjs';
const env={...settings,INBOX_OWNER_EMAIL:ownerEmail};
const origin='https://example.org';
const owner={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':ownerEmail};
const get=(path,headers={})=>worker.fetch(new Request(origin+path,{headers}),env);
const post=(fields,headers={},path='/admin/login',from=origin)=>
  worker.fetch(new Request(origin+path,formRequest(from,headers,fields)),env);
const sections=['/admin','/admin/form','/admin/google'];
const cookie=res=>res.headers.get('set-cookie').split(';')[0];
for(const path of sections){
  for(const headers of [{},owner,{cookie:'__Host-devsuzon=invalid'}]){
    const redirect=await get(path,headers);
    assert.equal(redirect.status,303);
    assert.equal(redirect.headers.get('location'),'/admin/login?next='+encodeURIComponent(path));
  }
}
const first=await get('/admin/login?next=https://example.com');
assert.match(first.headers.get('cache-control'),/no-store/);
assert.match(first.headers.get('content-security-policy'),/form-action 'self'/);
const html=await first.text();
assert(!html.includes(ownerEmail));
assert.doesNotMatch(html,/new-password|Create password|readonly|example.com/);
assert.match(html,/autocomplete="username"/);
assert.match(html,/autocomplete="current-password"/);
assert.equal((await post({},owner,'/admin/form')).status,401);
assert.equal((await post(credentials,{},'/admin/login','https://other.example')).status,403);
assert.equal((await post({...credentials,mode:'setup'})).status,401);
assert.equal((await post({...credentials,email:'someone@example.org'})).status,401);
auth.limited=true;
assert.equal((await post(credentials)).status,429);
auth.limited=false;
const setup=await post({...credentials,email:ownerEmail.toUpperCase(),next:'/admin/form'});
assert.equal(setup.status,303);
assert.equal(setup.headers.get('location'),'/admin/form');
assert.match(setup.headers.get('set-cookie'),/^__Host-devsuzon=.*; Secure; HttpOnly; SameSite=Lax; Path=\/; Max-Age=3600$/);
assert(!setup.headers.get('set-cookie').includes('do-not-expose'));
const session={cookie:cookie(setup)};
assert.equal((await get('/admin',session)).status,200);
assert.equal((await get('/admin',{...session,'oai-authenticated-user-email':'visitor@example.org'})).status,200);
for(const changes of [{id:'different'},{email:'different@example.org'},{email_confirmed_at:null},
                      {app_metadata:{},user_metadata:{devsuzon_admin:true}},{is_anonymous:true}]) {
  auth.changes=changes;
  assert.equal((await post(credentials)).status,401);
  assert.equal((await get('/admin',session)).status,303);
  assert.equal((await post({},session,'/admin/google')).status,401);
}
auth.changes={};
auth.down=true;
assert.equal((await get('/admin',session)).status,503);
auth.down=false;
auth.expired=true;
assert.equal((await get('/admin',session)).status,303);
auth.expired=false;
const login={...credentials,next:'//other.example'};
assert.equal((await post({...login,password:'wrong'})).status,401);
const fresh=await post(login);
assert.equal(fresh.headers.get('location'),'/admin');
const current={cookie:cookie(fresh)};
assert.equal((await get('/admin',session)).status,303);
assert.equal((await get('/admin',current)).status,200);
const now=Date.now;
Date.now=()=>now()+3600001;
assert.equal((await get('/admin',current)).status,303);
Date.now=now;
assert.equal((await get('/admin/logout',current)).status,405);
const logout=await post({},current,'/admin/logout');
assert.equal(logout.status,303);
assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
assert(auth.revoked);
assert.equal((await get('/admin',current)).status,303);
assert.equal((await post({},current,'/admin/form')).status,401);
assert.equal((await post(login)).status,303);
await db.query("update devsuzon.settings set value='{}' where key='admin'");
assert.equal((await post(credentials)).status,503);
await db.close();
console.log('Passed Supabase-only login, closed enrollment, admin checks, cookie security, access control, login, expiry, revocation and logout.');
