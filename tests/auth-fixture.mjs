import assert from 'node:assert/strict';
import {db,postgres,settings} from './database.mjs';

export const auth={};
export const ownerEmail='owner@example.com';
export const password=crypto.randomUUID();
export const credentials={email:ownerEmail,password};
const sessions=new Map();
const account={email:ownerEmail,id:crypto.randomUUID(),email_confirmed_at:new Date().toISOString(),app_metadata:{devsuzon_admin:true}};
await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-portfolio-key':settings.SUPABASE_WORKER_KEY})]);
await db.query("insert into devsuzon.settings(key,value) values ('admin',$1)",[JSON.stringify({id:account.id})]);
export async function service(url,opts) {
  const path=url.slice(settings.SUPABASE_URL.length);
  assert.equal(opts.headers.apikey,'test');
  if(path==='/rest/v1/rpc/devsuzon_api') return postgres(url,opts);
  assert(!opts.headers['x-portfolio-key']);
  if(path==='/auth/v1/token?grant_type=password'){
    if(auth.limited)return new Response('',{status:429});
    const data=JSON.parse(opts.body);
    if(data.email!==account.email || data.password!==password)
      return Response.json({error:'Invalid credentials'},{status:400});
    const token=crypto.randomUUID();
    const user={...account,...auth.changes};
    sessions.set(token,user);
    return Response.json({access_token:token,expires_in:3600,user,refresh_token:'do-not-expose'});
  }
  const token=opts.headers.Authorization.slice(7);
  if(path==='/auth/v1/user'){
    if(auth.down)throw Error('unreachable');
    if(!sessions.has(token) || auth.expired)return new Response('',{status:401});
    return Response.json({...sessions.get(token),...auth.changes});
  }
  assert.equal(path,'/auth/v1/logout?scope=local');
  auth.revoked=sessions.delete(token);
  return new Response(null,{status:204});
}
globalThis.fetch=service;
export const formRequest=(origin,headers,fields)=>({method:'POST',headers:{...headers,origin},body:new URLSearchParams(fields)});
export async function signedIn(call,origin,headers={}){
  const response=await call('/admin/login',formRequest(origin,headers,credentials));
  assert.equal(response.status,303);
  return {...headers,cookie:response.headers.get('set-cookie').split(';')[0]};
}
