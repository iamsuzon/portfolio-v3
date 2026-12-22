import {PGlite} from '@electric-sql/pglite';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

export const db = new PGlite();
export const settings = {
  SUPABASE_URL:'https://database.example',SUPABASE_WORKER_KEY:crypto.randomUUID(),SUPABASE_PUBLISHABLE_KEY:'test'
};
const digest = createHash('sha256').update(settings.SUPABASE_WORKER_KEY).digest('hex');
await db.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
await db.exec(readFileSync('supabase/migrations/001_portfolio.sql','utf8').replace('__KEY_DIGEST__',digest));
await db.exec('SET ROLE anon');
const api = (operation,args) => db.query('select public.devsuzon_api($1,$2) as data',[operation,JSON.stringify(args)]);
await assert.rejects(api('list',{}),/Access denied/);
export async function postgres(url,init) {
  assert.equal(String(url), settings.SUPABASE_URL+'/rest/v1/rpc/devsuzon_api');
  assert.equal(init.headers.apikey, settings.SUPABASE_PUBLISHABLE_KEY);
  await db.query("select set_config('request.headers',$1,false)",[JSON.stringify(init.headers)]);
  const {operation,args}=JSON.parse(init.body);
  const result=await api(operation,args);
  return Response.json(result.rows[0].data);
}
globalThis.fetch=postgres;
